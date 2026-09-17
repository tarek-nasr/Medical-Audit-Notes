import { useEffect, useMemo, useState } from 'react';
import { Cpg_clinicalfindingsService } from '../../generated/services/Cpg_clinicalfindingsService';
import { Cpg_clinicalfindingscpg_findingcategory, Cpg_clinicalfindingscpg_findingseverity } from '../../generated/models/Cpg_clinicalfindingsModel';
import type { Cpg_clinicalfindings } from '../../generated/models/Cpg_clinicalfindingsModel';
import { Cpg_egy_ipdmedicalauditsService } from '../../generated/services/Cpg_egy_ipdmedicalauditsService';
import { SystemusersService } from '../../generated/services/SystemusersService';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';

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
}

const AUDIT_SELECT = ['cpg_egy_ipdmedicalauditid', 'cpg_patientname', 'cpg_patientcode', 'cpg_patientphone', 'cpg_patientage', 'cpg_specialty', 'cpg_diagnosis', 'cpg_doctorname'];
const AUDIT_ID_CHUNK_SIZE = 50;

async function fetchAuditsByIds(ids: string[]): Promise<Map<string, AuditInfo>> {
  const map = new Map<string, AuditInfo>();
  for (let i = 0; i < ids.length; i += AUDIT_ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + AUDIT_ID_CHUNK_SIZE);
    const filter = chunk.map((id) => `cpg_egy_ipdmedicalauditid eq '${id}'`).join(' or ');
    const audits = await fetchAllPages((skipToken) =>
      Cpg_egy_ipdmedicalauditsService.getAll({ select: AUDIT_SELECT, filter, maxPageSize: 2000, skipToken }),
    );
    audits.forEach((a) => map.set(a.cpg_egy_ipdmedicalauditid, a));
  }
  return map;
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
    Cpg_clinicalfindingsService.getAll({ select: FINDING_SELECT_FIELDS, filter: FINDING_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [auditMap, setAuditMap] = useState<Map<string, AuditInfo>>(new Map());
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r._cpg_egy_ipdmedicalaudit_value).filter((id): id is string => !!id)));
    if (!ids.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAuditMap(new Map());
      return;
    }
    let cancelled = false;
    fetchAuditsByIds(ids).then((map) => {
      if (!cancelled) setAuditMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [rows]);

  useEffect(() => {
    const ids = Array.from(
      new Set(rows.flatMap((r) => [r._cpg_correctivetaskowner_value, r._cpg_preventivetaskowner_value]).filter((id): id is string => !!id)),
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
      { key: 'patient', header: 'Patient', render: (r) => formatText(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_patientname) },
      { key: 'patientCode', header: 'Patient Code', render: (r) => formatText(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_patientcode) },
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_diagnosis) },
      { key: 'specialty', header: 'Specialty', render: (r) => formatText(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_specialty) },
      { key: 'doctor', header: 'Doctor Name', render: (r) => formatText(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_doctorname) },
      { key: 'finding', header: 'Finding', render: (r) => formatText(r.cpg_findingtext) },
      { key: 'category', header: 'Category', render: (r) => formatText(r.cpg_findingcategory != null ? Cpg_clinicalfindingscpg_findingcategory[r.cpg_findingcategory] : undefined) },
      { key: 'severity', header: 'Severity', render: (r) => formatText(r.cpg_findingseverity != null ? Cpg_clinicalfindingscpg_findingseverity[r.cpg_findingseverity] : undefined) },
      { key: 'repeated', header: 'Repeated?', render: (r) => formatYesNo(r.cpg_findingrepeated) },
      { key: 'correctiveAction', header: 'Corrective Action', render: (r) => formatText(r.cpg_correctiveaction) },
      { key: 'correctiveOwner', header: 'Corrective Owner', render: (r) => formatText(userMap.get(r._cpg_correctivetaskowner_value || '')) },
      { key: 'preventiveAction', header: 'Preventive Action', render: (r) => formatText(r.cpg_preventiveaction) },
      { key: 'preventiveOwner', header: 'Preventive Owner', render: (r) => formatText(userMap.get(r._cpg_preventivetaskowner_value || '')) },
      { key: 'age', header: 'Age', render: (r) => formatNumber(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_patientage) },
      { key: 'phone', header: 'Phone', render: (r) => formatText(auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '')?.cpg_patientphone) },
    ],
    [auditMap, userMap],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const audit = auditMap.get(r._cpg_egy_ipdmedicalaudit_value || '');
      const matchesSearch =
        !q ||
        [r.cpg_findingtext, r.cpg_correctiveaction, r.cpg_preventiveaction, audit?.cpg_patientname, audit?.cpg_patientcode, audit?.cpg_diagnosis, audit?.cpg_doctorname]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(r.createdon.substring(0, 10), createdFrom, createdTo));
      return matchesSearch && matchesCreated;
    });
  }, [rows, search, createdFrom, createdTo, auditMap]);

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
          keyField={(r) => r.cpg_clinicalfindingid}
          loading={loading}
          error={error}
          emptyMessage="No clinical findings match your search."
        />
      </div>
    </div>
  );
}
