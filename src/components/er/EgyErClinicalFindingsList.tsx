import { useEffect, useMemo, useState } from 'react';
import { Cpg_clinicalfindingsService } from '../../dataverse/services';
import { Cpg_clinicalfindingscpg_findingcategory, Cpg_clinicalfindingscpg_findingseverity } from '../../generated/models/Cpg_clinicalfindingsModel';
import type { Cpg_clinicalfindings } from '../../generated/models/Cpg_clinicalfindingsModel';
import { BusinessunitsService, SystemusersService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';
import { localDateKey } from '../../utils/dates';

// Patient/audit fields of the EGY ER audit note each finding belongs to. cpg_auditornameformula
// and cpg_auditdateformula are formula columns, so they resolve via a plain $select.
interface PatientInfo {
  cpg_auditornameformula?: string;
  cpg_auditdateformula?: string;
  cpg_doctornamedotcare?: string;
  cpg_diagnosis?: string;
  cpg_patientname?: string;
  cpg_filenumberpatientid?: string;
  cpg_age?: number;
  cpg_mobilenumber?: string;
  cpg_specialtydotcare?: string;
  _cpg_bu_value?: string;
  _cpg_auditorname_value?: string;
}

const PATIENT_SELECT = [
  'cpg_auditornameformula',
  'cpg_auditdateformula',
  'cpg_doctornamedotcare',
  'cpg_diagnosis',
  'cpg_patientname',
  'cpg_filenumberpatientid',
  'cpg_age',
  'cpg_mobilenumber',
  'cpg_specialtydotcare',
  '_cpg_bu_value',
  '_cpg_auditorname_value',
];

// Auditor of the audit a finding belongs to: the cpg_auditorname lookup id, plus its display name
// from the FormattedValue annotation dataverseTable asks for (falling back to the user map).
const AUDITOR_NAME_ANNOTATION = '_cpg_auditorname_value@OData.Community.Display.V1.FormattedValue';

// The patient fields come back inline on each row via $expand of the cpg_EGY_ERMedicalAuditNote lookup.
function patientOf(r: Cpg_clinicalfindings): PatientInfo | undefined {
  return (r as { cpg_EGY_ERMedicalAuditNote?: PatientInfo | null }).cpg_EGY_ERMedicalAuditNote ?? undefined;
}

async function fetchBusinessUnits(): Promise<Map<string, string>> {
  const units = await fetchAllPages((skipToken) =>
    BusinessunitsService.getAll({ select: ['businessunitid', 'name'], filter: 'isdisabled eq false', maxPageSize: 2000, skipToken }),
  );
  return new Map(units.map((u) => [u.businessunitid, u.name]));
}

const FINDING_SELECT_FIELDS = [
  'cpg_clinicalfindingid',
  'cpg_findingtext',
  'cpg_findingcategory',
  'cpg_findingseverity',
  'cpg_findingrepeated',
  'cpg_correctiveaction',
  'cpg_preventiveaction',
  '_cpg_correctivetaskowner_value',
  '_cpg_preventivetaskowner_value',
  '_cpg_egy_ermedicalauditnote_value',
  'createdon',
];

// Only findings linked to a EGY ER audit note, on active records — keeps IPD and the other
// country's findings (same shared table) out of this page.
const FINDING_BASE_FILTER = '_cpg_egy_ermedicalauditnote_value ne null and statecode eq 0';

function formatYesNo(value?: boolean | null): string {
  return value == null ? '—' : value ? 'Yes' : 'No';
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

export function EgyErClinicalFindingsList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_clinicalfindingsService.getAll({ select: FINDING_SELECT_FIELDS, expand: { cpg_EGY_ERMedicalAuditNote: PATIENT_SELECT }, filter: FINDING_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [buFilter, setBuFilter] = useState('');
  const [businessUnitMap, setBusinessUnitMap] = useState<Map<string, string>>(new Map());
  const [auditorFilter, setAuditorFilter] = useState('');
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const today = localDateKey();

  useEffect(() => {
    let cancelled = false;
    fetchBusinessUnits().then((map) => {
      if (!cancelled) setBusinessUnitMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Corrective/Preventive owner names (and auditor names, when the annotation is missing).
  useEffect(() => {
    const ids = Array.from(
      new Set(
        rows
          .flatMap((r) => [r._cpg_correctivetaskowner_value, r._cpg_preventivetaskowner_value, patientOf(r)?._cpg_auditorname_value])
          .filter((id): id is string => !!id),
      ),
    );
    if (!ids.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUserMap(new Map());
      return;
    }
    let cancelled = false;
    fetchAllPages((skipToken) => SystemusersService.getAll({ select: ['systemuserid', 'fullname'], maxPageSize: 5000, skipToken })).then((users) => {
      if (!cancelled) setUserMap(new Map(users.filter((u) => u.fullname).map((u) => [u.systemuserid, u.fullname!])));
    });
    return () => {
      cancelled = true;
    };
  }, [rows]);

  const columns: DataTableColumn<Cpg_clinicalfindings>[] = useMemo(
    () => [
      { key: 'patient', header: 'Patient Name', render: (r) => formatText(patientOf(r)?.cpg_patientname) },
      { key: 'fileNumber', header: 'File Number/Patient ID', render: (r) => formatText(patientOf(r)?.cpg_filenumberpatientid) },
      { key: 'finding', header: 'Finding', render: (r) => formatText(r.cpg_findingtext) },
      { key: 'category', header: 'Category', render: (r) => formatText(r.cpg_findingcategory != null ? Cpg_clinicalfindingscpg_findingcategory[r.cpg_findingcategory] : undefined) },
      { key: 'severity', header: 'Severity', render: (r) => formatText(r.cpg_findingseverity != null ? Cpg_clinicalfindingscpg_findingseverity[r.cpg_findingseverity] : undefined) },
      { key: 'repeated', header: 'Repeated?', render: (r) => formatYesNo(r.cpg_findingrepeated) },
      { key: 'correctiveAction', header: 'Corrective Action', render: (r) => formatText(r.cpg_correctiveaction) },
      { key: 'correctiveOwner', header: 'Corrective Owner', render: (r) => formatText(userMap.get(r._cpg_correctivetaskowner_value || '')) },
      { key: 'preventiveAction', header: 'Preventive Action', render: (r) => formatText(r.cpg_preventiveaction) },
      { key: 'preventiveOwner', header: 'Preventive Owner', render: (r) => formatText(userMap.get(r._cpg_preventivetaskowner_value || '')) },
      { key: 'auditorName', header: 'Auditor Name', render: (r) => formatText(patientOf(r)?.cpg_auditornameformula) },
      { key: 'auditDate', header: 'Audit Date', render: (r) => formatText(patientOf(r)?.cpg_auditdateformula) },
      { key: 'doctor', header: 'Doctor Name (DotCare)', render: (r) => formatText(patientOf(r)?.cpg_doctornamedotcare) },
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(patientOf(r)?.cpg_diagnosis) },
      { key: 'specialty', header: 'Specialty (DotCare)', render: (r) => formatText(patientOf(r)?.cpg_specialtydotcare) },
      { key: 'age', header: 'Age', render: (r) => formatNumber(patientOf(r)?.cpg_age) },
      { key: 'mobile', header: 'Mobile Number', render: (r) => formatText(patientOf(r)?.cpg_mobilenumber) },
      { key: 'businessUnit', header: 'Business Unit', render: (r) => formatText(businessUnitMap.get(patientOf(r)?._cpg_bu_value || '')) },
    ],
    [userMap, businessUnitMap],
  );

  // Only the units that actually appear on this page's rows, sorted by name.
  const buOptions = useMemo(() => {
    const ids = new Set(rows.map((r) => patientOf(r)?._cpg_bu_value).filter((id): id is string => !!id && businessUnitMap.has(id)));
    return Array.from(ids)
      .map((id) => ({ id, name: businessUnitMap.get(id)! }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, businessUnitMap]);

  // Only the auditors that actually appear on this page's rows, sorted by name.
  const auditorOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const r of rows) {
      const patient = patientOf(r);
      const id = patient?._cpg_auditorname_value;
      if (!id || names.has(id)) continue;
      const label = (patient as Record<string, unknown>)[AUDITOR_NAME_ANNOTATION];
      names.set(id, (typeof label === 'string' && label) || patient?.cpg_auditornameformula || userMap.get(id) || id);
    }
    return Array.from(names, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, userMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const patient = patientOf(r);
      const matchesSearch =
        !q ||
        [
          r.cpg_findingtext,
          r.cpg_correctiveaction,
          r.cpg_preventiveaction,
          patient?.cpg_patientname,
          patient?.cpg_filenumberpatientid,
          patient?.cpg_diagnosis,
          patient?.cpg_doctornamedotcare,
          patient?.cpg_mobilenumber,
          patient?.cpg_specialtydotcare,
        ]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(localDateKey(r.createdon), createdFrom, createdTo));
      const matchesBu = !buFilter || patient?._cpg_bu_value === buFilter;
      const matchesAuditor = !auditorFilter || patient?._cpg_auditorname_value === auditorFilter;
      return matchesSearch && matchesBu && matchesAuditor && matchesCreated;
    });
  }, [rows, search, buFilter, auditorFilter, createdFrom, createdTo]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical ER / EGY"
        title="EGY Clinical Findings"
        subtitle="Clinical findings requiring correction, linked to EGY ER audits"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
        onReset={() => {
          setSearch('');
          setBuFilter('');
          setAuditorFilter('');
          setCreatedFrom('');
          setCreatedTo('');
        }}
        filters={
          <>
            <select className="header-filter-sel" value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
              <option value="">All Units</option>
              {buOptions.map((bu) => <option key={bu.id} value={bu.id}>{bu.name}</option>)}
            </select>
            <select className="header-filter-sel" value={auditorFilter} onChange={(e) => setAuditorFilter(e.target.value)}>
              <option value="">All Auditors</option>
              {auditorOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <input type="date" className="header-filter-date" title="Created from" max={today} value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
            <input type="date" className="header-filter-date" title="Created to" min={createdFrom || undefined} max={today} disabled={!createdFrom} value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
          </>
        }
      />
      <div className="page-body">
        <DataTable
          columns={columns}
          rows={filtered}
          keyField={(r) => r.cpg_clinicalfindingid}
          loading={loading}
          error={error}
          emptyMessage="No clinical findings match your search."
        />
      </div>
    </div>
  );
}
