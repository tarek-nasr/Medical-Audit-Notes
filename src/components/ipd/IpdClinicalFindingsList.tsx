import { useEffect, useMemo, useState } from 'react';
import { Cpg_clinicalfindingsService } from '../../dataverse/services';
import { Cpg_clinicalfindingscpg_findingcategory, Cpg_clinicalfindingscpg_findingseverity } from '../../generated/models/Cpg_clinicalfindingsModel';
import type { Cpg_clinicalfindings } from '../../generated/models/Cpg_clinicalfindingsModel';
import { SystemusersService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';
import { buOptionsOf, fetchIpdVisitBuById } from './ipdVisitBu';
import { fetchAllPages } from '../../utils/dataverse';
import { localDateKey } from '../../utils/dates';

// The audit record carries its own rollup copies of the visit's patient fields (kept in sync by
// the server), so a single hop to cpg_egy_ipdmedicalaudits is enough — no need to also join
// through ipd_visits.
interface AuditInfo {
  cpg_patientname?: string;
  cpg_patientcode?: string;
  cpg_patientphone?: string;
  cpg_patientage?: number;
  cpg_specialty?: string;
  cpg_diagnosis?: string;
  cpg_doctorname?: string;
  _cpg_ipdvisit_value?: string;
  _cpg_auditorname_value?: string;
}

const AUDIT_SELECT = ['cpg_patientname', 'cpg_patientcode', 'cpg_patientphone', 'cpg_patientage', 'cpg_specialty', 'cpg_diagnosis', 'cpg_doctorname', '_cpg_ipdvisit_value', '_cpg_auditorname_value'];

// Auditor of the audit a finding belongs to: the cpg_auditorname lookup id, plus its display name
// from the FormattedValue annotation dataverseTable asks for (falling back to the user map).
const AUDITOR_NAME_ANNOTATION = '_cpg_auditorname_value@OData.Community.Display.V1.FormattedValue';

// The audit fields come back inline on each row via $expand of the cpg_EGY_IPDMedicalAudit lookup.
function auditOf(r: Cpg_clinicalfindings): AuditInfo | undefined {
  return (r as { cpg_EGY_IPDMedicalAudit?: AuditInfo | null }).cpg_EGY_IPDMedicalAudit ?? undefined;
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
  '_cpg_egy_ipdmedicalaudit_value',
  'createdon',
];

const FINDING_BASE_FILTER = '_cpg_egy_ipdmedicalaudit_value ne null and statecode eq 0';

function formatYesNo(value?: boolean | null): string {
  return value == null ? '—' : value ? 'Yes' : 'No';
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

export function IpdClinicalFindingsList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_clinicalfindingsService.getAll({ select: FINDING_SELECT_FIELDS, expand: { cpg_EGY_IPDMedicalAudit: AUDIT_SELECT }, filter: FINDING_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [buFilter, setBuFilter] = useState('');
  const [buByVisitId, setBuByVisitId] = useState<Map<string, string>>(new Map());
  const [auditorFilter, setAuditorFilter] = useState('');
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const today = localDateKey();

  useEffect(() => {
    let cancelled = false;
    fetchIpdVisitBuById().then((m) => {
      if (!cancelled) setBuByVisitId(m);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const buOptions = useMemo(() => buOptionsOf(rows.map((r) => auditOf(r)?._cpg_ipdvisit_value), buByVisitId), [rows, buByVisitId]);

  useEffect(() => {
    const ids = Array.from(
      new Set(
        rows
          .flatMap((r) => [r._cpg_correctivetaskowner_value, r._cpg_preventivetaskowner_value, auditOf(r)?._cpg_auditorname_value])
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

  // Only the auditors that actually appear on this page's rows, sorted by name.
  const auditorOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const r of rows) {
      const audit = auditOf(r);
      const id = audit?._cpg_auditorname_value;
      if (!id || names.has(id)) continue;
      const label = (audit as Record<string, unknown>)[AUDITOR_NAME_ANNOTATION];
      names.set(id, (typeof label === 'string' && label) || userMap.get(id) || id);
    }
    return Array.from(names, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, userMap]);

  const columns: DataTableColumn<Cpg_clinicalfindings>[] = useMemo(
    () => [
      { key: 'patient', header: 'Patient', render: (r) => formatText(auditOf(r)?.cpg_patientname) },
      { key: 'patientCode', header: 'Patient Code', render: (r) => formatText(auditOf(r)?.cpg_patientcode) },
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(auditOf(r)?.cpg_diagnosis) },
      { key: 'specialty', header: 'Specialty', render: (r) => formatText(auditOf(r)?.cpg_specialty) },
      { key: 'doctor', header: 'Doctor Name', render: (r) => formatText(auditOf(r)?.cpg_doctorname) },
      { key: 'finding', header: 'Finding', render: (r) => formatText(r.cpg_findingtext) },
      { key: 'category', header: 'Category', render: (r) => formatText(r.cpg_findingcategory != null ? Cpg_clinicalfindingscpg_findingcategory[r.cpg_findingcategory] : undefined) },
      { key: 'severity', header: 'Severity', render: (r) => formatText(r.cpg_findingseverity != null ? Cpg_clinicalfindingscpg_findingseverity[r.cpg_findingseverity] : undefined) },
      { key: 'repeated', header: 'Repeated?', render: (r) => formatYesNo(r.cpg_findingrepeated) },
      { key: 'correctiveAction', header: 'Corrective Action', render: (r) => formatText(r.cpg_correctiveaction) },
      { key: 'correctiveOwner', header: 'Corrective Owner', render: (r) => formatText(userMap.get(r._cpg_correctivetaskowner_value || '')) },
      { key: 'preventiveAction', header: 'Preventive Action', render: (r) => formatText(r.cpg_preventiveaction) },
      { key: 'preventiveOwner', header: 'Preventive Owner', render: (r) => formatText(userMap.get(r._cpg_preventivetaskowner_value || '')) },
      { key: 'age', header: 'Age', render: (r) => formatNumber(auditOf(r)?.cpg_patientage) },
      { key: 'phone', header: 'Phone', render: (r) => formatText(auditOf(r)?.cpg_patientphone) },
    ],
    [userMap],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const audit = auditOf(r);
      const matchesSearch =
        !q ||
        [r.cpg_findingtext, r.cpg_correctiveaction, r.cpg_preventiveaction, audit?.cpg_patientname, audit?.cpg_patientcode, audit?.cpg_diagnosis, audit?.cpg_doctorname]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(localDateKey(r.createdon), createdFrom, createdTo));
      const matchesBu = !buFilter || buByVisitId.get(audit?._cpg_ipdvisit_value || '') === buFilter;
      const matchesAuditor = !auditorFilter || audit?._cpg_auditorname_value === auditorFilter;
      return matchesSearch && matchesBu && matchesAuditor && matchesCreated;
    });
  }, [rows, search, buFilter, auditorFilter, buByVisitId, createdFrom, createdTo]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical IPD"
        title="Clinical Finding"
        subtitle="Clinical findings requiring correction, linked to IPD audits"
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
              {buOptions.map((bu) => <option key={bu} value={bu}>{bu}</option>)}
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
