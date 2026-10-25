import { useEffect, useMemo, useState } from 'react';
import { Cpg_overusesService } from '../../dataverse/services';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import type { Cpg_overuses } from '../../generated/models/Cpg_overusesModel';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';
import { buOptionsOf, fetchIpdVisitBuById } from './ipdVisitBu';
import { localDateKey } from '../../utils/dates';

// Like Clinical Finding, the audit record already carries its own rollup copies of the visit's
// patient fields, so a single hop to cpg_egy_ipdmedicalaudits is enough here too.
interface AuditInfo {
  cpg_patientname?: string;
  cpg_patientcode?: string;
  cpg_patientphone?: string;
  cpg_patientage?: number;
  cpg_specialty?: string;
  cpg_diagnosis?: string;
  cpg_doctorname?: string;
  _cpg_ipdvisit_value?: string;
}

const AUDIT_SELECT = ['cpg_patientname', 'cpg_patientcode', 'cpg_patientphone', 'cpg_patientage', 'cpg_specialty', 'cpg_diagnosis', 'cpg_doctorname', '_cpg_ipdvisit_value'];

// The audit fields come back inline on each row via $expand of the cpg_Patient lookup.
function auditOf(r: Cpg_overuses): AuditInfo | undefined {
  return (r as { cpg_Patient?: AuditInfo | null }).cpg_Patient ?? undefined;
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
  '_cpg_patient_value',
  'createdon',
];

// Default view: only overuse records linked to an IPD audit note (the shared table also holds
// OPD/ER rows via their own dedicated lookups — _cpg_patient_value is IPD's), on active records.
const OVERUSE_BASE_FILTER = '_cpg_patient_value ne null and statecode eq 0';

function formatYesNo(value?: boolean | null): string {
  return value == null ? '—' : value ? 'Yes' : 'No';
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

export function IpdOverusesList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_overusesService.getAll({ select: OVERUSE_SELECT_FIELDS, expand: { cpg_Patient: AUDIT_SELECT }, filter: OVERUSE_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [buFilter, setBuFilter] = useState('');
  const [buByVisitId, setBuByVisitId] = useState<Map<string, string>>(new Map());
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

  const columns: DataTableColumn<Cpg_overuses>[] = useMemo(
    () => [
      { key: 'name', header: 'Name', render: (r) => formatText(r.cpg_name) },
      { key: 'patient', header: 'Patient Name', render: (r) => formatText(auditOf(r)?.cpg_patientname) },
      { key: 'patientCode', header: 'Patient Code', render: (r) => formatText(auditOf(r)?.cpg_patientcode) },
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
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(auditOf(r)?.cpg_diagnosis) },
      { key: 'specialty', header: 'Specialty', render: (r) => formatText(auditOf(r)?.cpg_specialty) },
      { key: 'doctor', header: 'Doctor Name', render: (r) => formatText(auditOf(r)?.cpg_doctorname) },
      { key: 'age', header: 'Age', render: (r) => formatNumber(auditOf(r)?.cpg_patientage) },
      { key: 'phone', header: 'Phone', render: (r) => formatText(auditOf(r)?.cpg_patientphone) },
    ],
    [],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const audit = auditOf(r);
      const matchesSearch =
        !q ||
        [r.cpg_name, r.cpg_auditorcomment, r.cpg_physicianreply, audit?.cpg_patientname, audit?.cpg_patientcode, audit?.cpg_diagnosis, audit?.cpg_doctorname]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(localDateKey(r.createdon), createdFrom, createdTo));
      const matchesBu = !buFilter || buByVisitId.get(audit?._cpg_ipdvisit_value || '') === buFilter;
      return matchesSearch && matchesBu && matchesCreated;
    });
  }, [rows, search, buFilter, buByVisitId, createdFrom, createdTo]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical IPD"
        title="Overuses"
        subtitle="Overuse records linked to IPD audits"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
        onReset={() => {
          setSearch('');
          setBuFilter('');
          setCreatedFrom('');
          setCreatedTo('');
        }}
        filters={
          <>
            <select className="header-filter-sel" value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
              <option value="">All Units</option>
              {buOptions.map((bu) => <option key={bu} value={bu}>{bu}</option>)}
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
          keyField={(r) => r.cpg_overuseid}
          loading={loading}
          error={error}
          emptyMessage="No overuse records match your search."
        />
      </div>
    </div>
  );
}
