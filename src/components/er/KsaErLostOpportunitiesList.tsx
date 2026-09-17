import { useEffect, useMemo, useState } from 'react';
import { Cpg_ksalostopportunitiesService } from '../../generated/services/Cpg_ksalostopportunitiesService';
import type { Cpg_ksalostopportunities } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { Cpg_ksalostopportunitiescpg_type, Cpg_ksalostopportunitiescpg_status } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { Cpg_ksa_ermedicalauditnotesService } from '../../generated/services/Cpg_ksa_ermedicalauditnotesService';
import { BusinessunitsService } from '../../generated/services/BusinessunitsService';
import { useEntityList } from '../../hooks/useEntityList';
import { useRefLists } from '../../hooks/useRefLists';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { enumToOptions } from '../opd/enumOptions';
import { formatText, formatNumber, formatDate } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

function StatusBadge({ status }: { status?: string }) {
  const cls = status === 'Approved' ? 'b-approved' : status === 'Rejected' ? 'b-changes' : 'b-submitted';
  return <span className={`badge ${cls}`}>{status ?? '—'}</span>;
}

// NOTE on "…name" fields: this SDK never resolves OData FormattedValue annotations onto the
// generated "xxxname" companion properties (e.g. cpg_typename, cpg_statusname, cpg_specialtiesname,
// cpg_businessunitname) — they're always undefined at runtime, select or no select. Choice/optionset
// values are resolved below via the exported const enum maps instead; lookup values are resolved
// via small client-side joins against the referenced entity's own genuine name field.

interface PatientInfo {
  cpg_patientname?: string;
  cpg_filenumberpatientid?: string;
  cpg_date?: string;
  cpg_diagnosis?: string;
  cpg_doctornamedotcare?: string;
  _cpg_specialties_value?: string;
  _cpg_bu_value?: string;
}

const PATIENT_SELECT = [
  'cpg_ksa_ermedicalauditnoteid',
  'cpg_patientname',
  'cpg_filenumberpatientid',
  'cpg_date',
  'cpg_diagnosis',
  'cpg_doctornamedotcare',
  '_cpg_specialties_value',
  '_cpg_bu_value',
];
const PATIENT_ID_CHUNK_SIZE = 50;

async function fetchPatientsByIds(ids: string[]): Promise<Map<string, PatientInfo>> {
  const map = new Map<string, PatientInfo>();
  for (let i = 0; i < ids.length; i += PATIENT_ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + PATIENT_ID_CHUNK_SIZE);
    const filter = chunk.map((id) => `cpg_ksa_ermedicalauditnoteid eq '${id}'`).join(' or ');
    const patients = await fetchAllPages((skipToken) =>
      Cpg_ksa_ermedicalauditnotesService.getAll({ select: PATIENT_SELECT, filter, maxPageSize: 2000, skipToken }),
    );
    patients.forEach((p) => map.set(p.cpg_ksa_ermedicalauditnoteid, p));
  }
  return map;
}

async function fetchBusinessUnits(): Promise<Map<string, string>> {
  const units = await fetchAllPages((skipToken) =>
    BusinessunitsService.getAll({ select: ['businessunitid', 'name'], filter: 'isdisabled eq false', maxPageSize: 2000, skipToken }),
  );
  return new Map(units.map((u) => [u.businessunitid, u.name]));
}

const LO_SELECT_FIELDS = [
  'cpg_ksalostopportunityid',
  'cpg_type',
  'cpg_status',
  'cpg_price',
  'cr18c_clvprice',
  'cpg_medicalauditcomment',
  'cpg_physicianscomment',
  '_cpg_clv_value',
  '_cpg_cmp_value',
  '_cpg_patienter_value',
  'createdon',
];

// Default view: only opportunities linked to an ER patient (the shared Lost Opportunities
// table also holds OPD rows via _cpg_patient_value, which this view excludes), on active records.
const LO_BASE_FILTER = '_cpg_patienter_value ne null and statecode eq 0';

export function KsaErLostOpportunitiesList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_ksalostopportunitiesService.getAll({ select: LO_SELECT_FIELDS, filter: LO_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [patientMap, setPatientMap] = useState<Map<string, PatientInfo>>(new Map());
  const [businessUnitMap, setBusinessUnitMap] = useState<Map<string, string>>(new Map());
  const today = new Date().toISOString().split('T')[0];
  const refLists = useRefLists();

  const clvMap = useMemo(() => new Map(refLists.ksaClvs.map((c) => [c.id, c.label])), [refLists.ksaClvs]);
  const cmpMap = useMemo(() => new Map(refLists.ksaCmps.map((c) => [c.id, c.label])), [refLists.ksaCmps]);
  const specialtyMap = useMemo(() => new Map(refLists.specialties.map((s) => [s.id, s.label])), [refLists.specialties]);

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r._cpg_patienter_value).filter((id): id is string => !!id)));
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

  const columns: DataTableColumn<Cpg_ksalostopportunities>[] = useMemo(
    () => [
      { key: 'patient', header: 'Patient', render: (r) => formatText(patientMap.get(r._cpg_patienter_value || '')?.cpg_patientname) },
      { key: 'fileNumber', header: 'File Number/Patient ID', render: (r) => formatText(patientMap.get(r._cpg_patienter_value || '')?.cpg_filenumberpatientid) },
      { key: 'date', header: 'Date', render: (r) => formatDate(patientMap.get(r._cpg_patienter_value || '')?.cpg_date) },
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(patientMap.get(r._cpg_patienter_value || '')?.cpg_diagnosis) },
      {
        key: 'specialties',
        header: 'Specialities',
        render: (r) => formatText(specialtyMap.get(patientMap.get(r._cpg_patienter_value || '')?._cpg_specialties_value || '')),
      },
      { key: 'type', header: 'Type', render: (r) => formatText(r.cpg_type != null ? Cpg_ksalostopportunitiescpg_type[r.cpg_type] : undefined) },
      { key: 'clv', header: 'CLV', render: (r) => formatText(clvMap.get(r._cpg_clv_value || '')) },
      { key: 'price', header: 'Price', render: (r) => formatNumber(r.cpg_price ?? r.cr18c_clvprice) },
      { key: 'cmp', header: 'CMP', render: (r) => formatText(cmpMap.get(r._cpg_cmp_value || '')) },
      {
        key: 'status',
        header: 'Status',
        render: (r) => <StatusBadge status={r.cpg_status != null ? Cpg_ksalostopportunitiescpg_status[r.cpg_status] : undefined} />,
      },
      { key: 'physicianComment', header: "Physician's Comment", render: (r) => formatText(r.cpg_physicianscomment) },
      { key: 'medicalComment', header: 'Medical Audit Comment', render: (r) => formatText(r.cpg_medicalauditcomment) },
      { key: 'doctor', header: 'Doctor Name (Dot Care)', render: (r) => formatText(patientMap.get(r._cpg_patienter_value || '')?.cpg_doctornamedotcare) },
      {
        key: 'businessUnit',
        header: 'Business Unit',
        render: (r) => formatText(businessUnitMap.get(patientMap.get(r._cpg_patienter_value || '')?._cpg_bu_value || '')),
      },
    ],
    [patientMap, clvMap, cmpMap, specialtyMap, businessUnitMap],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesSearch =
        !q ||
        [
          patientMap.get(r._cpg_patienter_value || '')?.cpg_patientname,
          clvMap.get(r._cpg_clv_value || ''),
          cmpMap.get(r._cpg_cmp_value || ''),
          r.cpg_medicalauditcomment,
          r.cpg_physicianscomment,
          patientMap.get(r._cpg_patienter_value || '')?.cpg_filenumberpatientid,
          patientMap.get(r._cpg_patienter_value || '')?.cpg_diagnosis,
          patientMap.get(r._cpg_patienter_value || '')?.cpg_doctornamedotcare,
        ]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesStatus = !statusFilter || String(r.cpg_status) === statusFilter;
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(r.createdon.substring(0, 10), createdFrom, createdTo));
      return matchesSearch && matchesStatus && matchesCreated;
    });
  }, [rows, search, statusFilter, createdFrom, createdTo, patientMap, clvMap, cmpMap]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical ER / KSA"
        title="KSA Lost Opportunities"
        subtitle="Lost CLV/CMP opportunities linked to KSA ER patients"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
        filters={
          <>
            <select className="header-filter-sel" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {enumToOptions(Cpg_ksalostopportunitiescpg_status).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input type="date" className="header-filter-date" title="Created from" max={today} value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
            <input type="date" className="header-filter-date" title="Created to" min={createdFrom || undefined} max={today} disabled={!createdFrom} value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
            {(statusFilter || createdFrom || createdTo) && (
              <button
                className="header-filter-reset"
                onClick={() => {
                  setStatusFilter('');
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
          keyField={(r) => r.cpg_ksalostopportunityid}
          loading={loading}
          error={error}
          emptyMessage="No lost opportunities match your search."
        />
      </div>
    </div>
  );
}
