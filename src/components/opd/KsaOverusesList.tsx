import { useEffect, useMemo, useState } from 'react';
import { Cpg_overusesService } from '../../generated/services/Cpg_overusesService';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import type { Cpg_overuses } from '../../generated/models/Cpg_overusesModel';
import { Cpg_medicalauditnotesService } from '../../generated/services/Cpg_medicalauditnotesService';
import { BusinessunitsService } from '../../generated/services/BusinessunitsService';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';

// cpg_auditornameformula/cpg_auditdateformula are genuine formula columns on the audit note
// (server-computed text, not a lookup FormattedValue companion), so — unlike most "…name"
// fields in this app — they resolve correctly via a plain $select. KSA's file-number field is
// cpg_filenumber, not EGY's cpg_filenumberpatientid.
interface PatientInfo {
  cpg_auditornameformula?: string;
  cpg_auditdateformula?: string;
  cpg_doctornamedotcare?: string;
  cpg_diagnosis2?: string;
  cpg_patientname?: string;
  cpg_filenumber?: string;
  cpg_agerange?: number;
  cpg_mobilenumber?: string;
  cpg_specialtydotcare?: string;
  _cpg_businessunit_value?: string;
}

const PATIENT_SELECT = [
  'cpg_medicalauditnoteid',
  'cpg_auditornameformula',
  'cpg_auditdateformula',
  'cpg_doctornamedotcare',
  'cpg_diagnosis2',
  'cpg_patientname',
  'cpg_filenumber',
  'cpg_agerange',
  'cpg_mobilenumber',
  'cpg_specialtydotcare',
  '_cpg_businessunit_value',
];
const PATIENT_ID_CHUNK_SIZE = 50;

async function fetchPatientsByIds(ids: string[]): Promise<Map<string, PatientInfo>> {
  const map = new Map<string, PatientInfo>();
  for (let i = 0; i < ids.length; i += PATIENT_ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + PATIENT_ID_CHUNK_SIZE);
    const filter = chunk.map((id) => `cpg_medicalauditnoteid eq '${id}'`).join(' or ');
    const patients = await fetchAllPages((skipToken) =>
      Cpg_medicalauditnotesService.getAll({ select: PATIENT_SELECT, filter, maxPageSize: 2000, skipToken }),
    );
    patients.forEach((p) => map.set(p.cpg_medicalauditnoteid, p));
  }
  return map;
}

async function fetchBusinessUnits(): Promise<Map<string, string>> {
  const units = await fetchAllPages((skipToken) =>
    BusinessunitsService.getAll({ select: ['businessunitid', 'name'], filter: 'isdisabled eq false', maxPageSize: 2000, skipToken }),
  );
  return new Map(units.map((u) => [u.businessunitid, u.name]));
}

const OVERUSE_SELECT_FIELDS = [
  'cpg_overuseid',
  'cpg_name',
  'cpg_overuse',
  'cpg_overusecategory',
  'cpg_overusereason',
  'cpg_auditorcomment',
  'cpg_documentationgap',
  'cpg_physicianreply',
  '_cpg_patientopd_ksa_value',
  'createdon',
];

// Default view: only overuse records linked to a KSA OPD audit note, on active records — this
// keeps EGY/ER/IPD overuse rows (same shared table) out of this OPD-specific page.
const OVERUSE_BASE_FILTER = '_cpg_patientopd_ksa_value ne null and statecode eq 0';

function formatYesNo(value?: boolean | null): string {
  return value == null ? '—' : value ? 'Yes' : 'No';
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

export function KsaOverusesList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_overusesService.getAll({ select: OVERUSE_SELECT_FIELDS, filter: OVERUSE_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [patientMap, setPatientMap] = useState<Map<string, PatientInfo>>(new Map());
  const [businessUnitMap, setBusinessUnitMap] = useState<Map<string, string>>(new Map());
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r._cpg_patientopd_ksa_value).filter((id): id is string => !!id)));
    if (!ids.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPatientMap(new Map());
      return;
    }
    let cancelled = false;
    fetchPatientsByIds(ids).then((map) => {
      if (!cancelled) setPatientMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [rows]);

  useEffect(() => {
    let cancelled = false;
    fetchBusinessUnits().then((map) => {
      if (!cancelled) setBusinessUnitMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const columns: DataTableColumn<Cpg_overuses>[] = useMemo(
    () => [
      { key: 'name', header: 'Name', render: (r) => formatText(r.cpg_name) },
      { key: 'overuse', header: 'Overuse', render: (r) => formatYesNo(r.cpg_overuse) },
      {
        key: 'category',
        header: 'Overuse Category',
        render: (r) => formatText(r.cpg_overusecategory != null ? Cpg_overusescpg_overusecategory[r.cpg_overusecategory] : undefined),
      },
      {
        key: 'reason',
        header: 'Overuse Reason',
        render: (r) => formatText(r.cpg_overusereason != null ? Cpg_overusescpg_overusereason[r.cpg_overusereason] : undefined),
      },
      { key: 'auditorComment', header: 'Auditor Comment', render: (r) => formatText(r.cpg_auditorcomment) },
      { key: 'documentationGap', header: 'Documentation Gap', render: (r) => formatYesNo(r.cpg_documentationgap) },
      { key: 'physicianReply', header: 'Physician Reply', render: (r) => formatText(r.cpg_physicianreply) },
      { key: 'auditorName', header: 'Auditor Name', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_auditornameformula) },
      { key: 'auditDate', header: 'Audit Date', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_auditdateformula) },
      { key: 'doctor', header: 'Doctor Name (DotCare)', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_doctornamedotcare) },
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_diagnosis2) },
      { key: 'patient', header: 'Patient Name', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_patientname) },
      { key: 'fileNumber', header: 'File Number/Patient ID', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_filenumber) },
      { key: 'age', header: 'Age', render: (r) => formatNumber(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_agerange) },
      { key: 'mobile', header: 'Mobile Number', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_mobilenumber) },
      { key: 'specialty', header: 'Specialty (DotCare)', render: (r) => formatText(patientMap.get(r._cpg_patientopd_ksa_value || '')?.cpg_specialtydotcare) },
      {
        key: 'businessUnit',
        header: 'Business Unit',
        render: (r) => formatText(businessUnitMap.get(patientMap.get(r._cpg_patientopd_ksa_value || '')?._cpg_businessunit_value || '')),
      },
    ],
    [patientMap, businessUnitMap],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const patient = patientMap.get(r._cpg_patientopd_ksa_value || '');
      const matchesSearch =
        !q ||
        [
          r.cpg_name,
          r.cpg_auditorcomment,
          r.cpg_physicianreply,
          patient?.cpg_patientname,
          patient?.cpg_filenumber,
          patient?.cpg_diagnosis2,
          patient?.cpg_doctornamedotcare,
          patient?.cpg_mobilenumber,
          patient?.cpg_specialtydotcare,
        ]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(r.createdon.substring(0, 10), createdFrom, createdTo));
      return matchesSearch && matchesCreated;
    });
  }, [rows, search, createdFrom, createdTo, patientMap]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical OPD / KSA"
        title="KSA Overuses"
        subtitle="Overuse records linked to KSA OPD patients"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
        filters={
          <>
            <input type="date" className="header-filter-date" title="Created from" max={today} value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
            <input type="date" className="header-filter-date" title="Created to" min={createdFrom || undefined} max={today} disabled={!createdFrom} value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
            {(createdFrom || createdTo) && (
              <button
                className="header-filter-reset"
                onClick={() => {
                  setCreatedFrom('');
                  setCreatedTo('');
                }}
              >
                ✕ Reset
              </button>
            )}
          </>
        }
      />
      <div className="page-body">
        <DataTable
          columns={columns}
          rows={filtered}
          keyField={(r) => r.cpg_overuseid}
          loading={loading}
          error={error}
          emptyMessage="No overuse records match your search."
        />
      </div>
    </div>
  );
}
