import { useEffect, useMemo, useState } from 'react';
import { Cpg_overusesService } from '../../generated/services/Cpg_overusesService';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import type { Cpg_overuses } from '../../generated/models/Cpg_overusesModel';
import { Cpg_egy_ipdmedicalauditsService } from '../../generated/services/Cpg_egy_ipdmedicalauditsService';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';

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
    Cpg_overusesService.getAll({ select: OVERUSE_SELECT_FIELDS, filter: OVERUSE_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [auditMap, setAuditMap] = useState<Map<string, AuditInfo>>(new Map());
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r._cpg_patient_value).filter((id): id is string => !!id)));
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

  const columns: DataTableColumn<Cpg_overuses>[] = useMemo(
    () => [
      { key: 'name', header: 'Name', render: (r) => formatText(r.cpg_name) },
      { key: 'patient', header: 'Patient Name', render: (r) => formatText(auditMap.get(r._cpg_patient_value || '')?.cpg_patientname) },
      { key: 'patientCode', header: 'Patient Code', render: (r) => formatText(auditMap.get(r._cpg_patient_value || '')?.cpg_patientcode) },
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
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(auditMap.get(r._cpg_patient_value || '')?.cpg_diagnosis) },
      { key: 'specialty', header: 'Specialty', render: (r) => formatText(auditMap.get(r._cpg_patient_value || '')?.cpg_specialty) },
      { key: 'doctor', header: 'Doctor Name', render: (r) => formatText(auditMap.get(r._cpg_patient_value || '')?.cpg_doctorname) },
      { key: 'age', header: 'Age', render: (r) => formatNumber(auditMap.get(r._cpg_patient_value || '')?.cpg_patientage) },
      { key: 'phone', header: 'Phone', render: (r) => formatText(auditMap.get(r._cpg_patient_value || '')?.cpg_patientphone) },
    ],
    [auditMap],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const audit = auditMap.get(r._cpg_patient_value || '');
      const matchesSearch =
        !q ||
        [r.cpg_name, r.cpg_auditorcomment, r.cpg_physicianreply, audit?.cpg_patientname, audit?.cpg_patientcode, audit?.cpg_diagnosis, audit?.cpg_doctorname]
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
        title="Overuses"
        subtitle="Overuse records linked to IPD audits"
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
