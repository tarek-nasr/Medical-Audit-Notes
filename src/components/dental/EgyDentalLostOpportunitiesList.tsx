import { useEffect, useMemo, useState } from 'react';
import { Cpg_egy_dentallostopportunitiesService } from '../../dataverse/services';
import type { Cpg_egy_dentallostopportunities } from '../../generated/models/Cpg_egy_dentallostopportunitiesModel';
import { Cpg_egy_dentallostopportunitiescpg_type, Cpg_egy_dentallostopportunitiescpg_status } from '../../generated/models/Cpg_egy_dentallostopportunitiesModel';
import { Cpg_egy_clvdentalsService } from '../../dataverse/services';
import { Cpg_egy_ttp_dentalsService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { enumToOptions } from '../opd/enumOptions';
import { formatText, formatNumber, formatClockDate } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';
import { Loader } from '../common/Loader';
import { useToast } from '../Toast';
import { DENTAL_LO_PATIENT_SELECT, dentalLoPatient, exportEgyDentalLostOpportunitiesToExcel } from './exportDentalExcel';
import { localDateKey } from '../../utils/dates';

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

const patientOf = dentalLoPatient;

// Only the Base interface's fields are real, selectable OData columns — the generated model's
// "extended" companions (cpg_clvname, cpg_ttpname, cpg_clvprice, cpg_ttpprice, cpg_typename,
// cpg_statusname, cpg_patientname, ...) are not actual columns on this table and a $select
// naming one throws a hard 400 ("Could not find a property named ..."). CLV/TTP service names
// are joined in separately below instead, and Type/Status labels come from the enum maps.
const LO_SELECT_FIELDS = [
  'cpg_egy_dentallostopportunityid',
  'cpg_type',
  'cpg_status',
  'cpg_clvfinalprice',
  'cpg_ttpfinalprice',
  'cpg_dentistscomment',
  'cpg_dentalauditcomment',
  '_cpg_clv_value',
  '_cpg_ttp_value',
  '_cpg_patient_value',
  'createdon',
];

// Default view: only opportunities linked to a patient, on active records, newest first.
const LO_BASE_FILTER = '_cpg_patient_value ne null and statecode eq 0';

async function fetchClvNames(): Promise<Map<string, string>> {
  const rows = await fetchAllPages((skipToken) =>
    Cpg_egy_clvdentalsService.getAll({ select: ['cpg_egy_clvdentalid', 'cpg_clvservicename'], maxPageSize: 2000, skipToken }),
  );
  return new Map(rows.map((r) => [r.cpg_egy_clvdentalid, r.cpg_clvservicename]));
}

async function fetchTtpNames(): Promise<Map<string, string>> {
  const rows = await fetchAllPages((skipToken) =>
    Cpg_egy_ttp_dentalsService.getAll({ select: ['cpg_egy_ttp_dentalid', 'cpg_ttpservicename'], maxPageSize: 2000, skipToken }),
  );
  return new Map(rows.map((r) => [r.cpg_egy_ttp_dentalid, r.cpg_ttpservicename]));
}

export function EgyDentalLostOpportunitiesList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_egy_dentallostopportunitiesService.getAll({ select: LO_SELECT_FIELDS, expand: { cpg_Patient: DENTAL_LO_PATIENT_SELECT }, filter: LO_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [buFilter, setBuFilter] = useState('');
  const [exporting, setExporting] = useState(false);
  const toast = useToast();
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [clvNameById, setClvNameById] = useState<Map<string, string>>(new Map());
  const [ttpNameById, setTtpNameById] = useState<Map<string, string>>(new Map());
  const today = localDateKey();

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchClvNames(), fetchTtpNames()]).then(([clvs, ttps]) => {
      if (!cancelled) {
        setClvNameById(clvs);
        setTtpNameById(ttps);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const columns: DataTableColumn<Cpg_egy_dentallostopportunities>[] = useMemo(
    () => [
      { key: 'patient', header: 'Patient', render: (r) => formatText(patientOf(r)?.cpg_patientname) },
      { key: 'fileNumber', header: 'File Number', render: (r) => formatText(patientOf(r)?.cpg_filenumberpatientid) },
      { key: 'date', header: 'Exam Date', render: (r) => formatClockDate(patientOf(r)?.cpg_date) },
      { key: 'doctor', header: 'Doctor (Dot Care)', render: (r) => formatText(patientOf(r)?.cpg_doctornamedotcare) },
      { key: 'specialty', header: 'Specialty', render: (r) => formatText(patientOf(r)?.cpg_specialty) },
      { key: 'type', header: 'Type', render: (r) => formatText(r.cpg_type != null ? Cpg_egy_dentallostopportunitiescpg_type[r.cpg_type] : undefined) },
      { key: 'service', header: 'CLV / TTP', render: (r) => formatText(r.cpg_type === 769380001 ? clvNameById.get(r._cpg_clv_value || '') : ttpNameById.get(r._cpg_ttp_value || '')) },
      { key: 'price', header: 'Price', render: (r) => formatNumber(r.cpg_type === 769380001 ? r.cpg_clvfinalprice : r.cpg_ttpfinalprice) },
      {
        key: 'status',
        header: 'Status',
        render: (r) => <StatusBadge status={r.cpg_status != null ? Cpg_egy_dentallostopportunitiescpg_status[r.cpg_status] : undefined} />,
      },
      { key: 'dentistComment', header: 'Dentist Comment', render: (r) => formatText(r.cpg_dentistscomment) },
      { key: 'auditComment', header: 'Audit Comment', render: (r) => formatText(r.cpg_dentalauditcomment) },
    ],
    [clvNameById, ttpNameById],
  );

  const buOptions = useMemo(
    () => [...new Set(rows.map((r) => patientOf(r)?.cpg_bu).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b)),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesSearch =
        !q ||
        [
          patientOf(r)?.cpg_patientname,
          clvNameById.get(r._cpg_clv_value || ''),
          ttpNameById.get(r._cpg_ttp_value || ''),
          r.cpg_dentistscomment,
          r.cpg_dentalauditcomment,
          patientOf(r)?.cpg_filenumberpatientid,
          patientOf(r)?.cpg_doctornamedotcare,
        ]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesType = !typeFilter || String(r.cpg_type) === typeFilter;
      const matchesStatus = !statusFilter || String(r.cpg_status) === statusFilter;
      const matchesBu = !buFilter || patientOf(r)?.cpg_bu === buFilter;
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(localDateKey(r.createdon), createdFrom, createdTo));
      return matchesSearch && matchesType && matchesStatus && matchesBu && matchesCreated;
    });
  }, [rows, search, typeFilter, statusFilter, buFilter, createdFrom, createdTo, clvNameById, ttpNameById]);

  function handleExport() {
    setExporting(true);
    try {
      const count = exportEgyDentalLostOpportunitiesToExcel(filtered, clvNameById, ttpNameById);
      toast('Exported', `Exported ${count.toLocaleString()} records.`, 'success');
    } catch (err) {
      toast('Export failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <ListPageHeader
        breadcrumb="Dental / EGY"
        title="EGY Dental Lost Opportunities"
        subtitle="Lost CLV/TTP opportunities linked to patients"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
        onReset={() => {
          setSearch('');
          setTypeFilter('');
          setStatusFilter('');
          setBuFilter('');
          setCreatedFrom('');
          setCreatedTo('');
        }}
        filters={
          <>
            <select className="header-filter-sel" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">All Types</option>
              {enumToOptions(Cpg_egy_dentallostopportunitiescpg_type).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="header-filter-sel" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {enumToOptions(Cpg_egy_dentallostopportunitiescpg_status).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="header-filter-sel" value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
              <option value="">All BUs</option>
              {buOptions.map((bu) => <option key={bu} value={bu}>{bu}</option>)}
            </select>
            <input type="date" className="header-filter-date" title="Created from" max={today} value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
            <input type="date" className="header-filter-date" title="Created to" min={createdFrom || undefined} max={today} disabled={!createdFrom} value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
          </>
        }
        actions={
          <button
            className="btn btn-outline"
            onClick={handleExport}
            disabled={exporting || loading || filtered.length === 0}
            title="Export the currently filtered lost opportunities to Excel"
          >
            {exporting ? <Loader inline size="small" label="Exporting…" /> : '⭳ Export to Excel'}
          </button>
        }
      />
      <div className="page-body">
        <DataTable
          columns={columns}
          rows={filtered}
          keyField={(r) => r.cpg_egy_dentallostopportunityid}
          loading={loading}
          error={error}
          emptyMessage="No lost opportunities match your search."
        />
      </div>
    </div>
  );
}
