import { useEffect, useMemo, useRef, useState } from 'react';
import { Cpg_ksa_dentalauditnotesesService } from '../../dataverse/services';
import type { Cpg_ksa_dentalauditnoteses, Cpg_ksa_dentalauditnotesesBase } from '../../generated/models/Cpg_ksa_dentalauditnotesesModel';
import { Cpg_ksa_dentalauditnotesescpg_calltoaction } from '../../generated/models/Cpg_ksa_dentalauditnotesesModel';
import { SystemusersService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { fetchAllPages } from '../../utils/dataverse';
import { fetchDistinctValues } from '../../dataverse/crossEnv';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { TopScrollBar } from '../common/TopScrollBar';
import { Pager } from '../tables/Pager';
import { KsaDentalAuditModal } from './KsaDentalAuditModal';
import { AssignUserModal } from '../opd/AssignUserModal';
import { exportKsaDentalToExcel } from './exportDentalExcel';
import { Loader } from '../common/Loader';
import { useToast } from '../Toast';
import { formatClockDate } from '../../utils/format';
import '../../styles/opd-audit.css';
import { clockDateKey, clockDayRangeFilter, localDateKey, localDayRangeFilter } from '../../utils/dates';

const BASE_FILTER = 'statecode eq 0';

// Narrows the payload to only what the list, its filters, the audit modal (both tabs), and the
// Excel export actually read — a single comprehensive select so the modal never opens on a
// blank form (same field it receives is the already-loaded list row, not a separate fetch).
const SELECT_FIELDS = [
  'cpg_ksa_dentalauditnotesid',
  'cpg_patientname',
  'cpg_visit_id',
  'cpg_filenumberpatientid',
  'cpg_mobilenumber',
  'cpg_date',
  'cpg_doctornamedotcare',
  'cpg_specialty',
  'cpg_account',
  'cpg_subaccount',
  'cpg_bu',
  'cpg_paymenttype',
  'cpg_followup',
  'cpg_visitid',
  'cpg_filereviewed',
  'cpg_auditdate',
  'cpg_auditnotes',
  'cpg_doctoremail',
  'cpg_clvcount',
  'cpg_clvvalue',
  'cpg_ttpcount',
  'cpg_ttpvalue',
  'cpg_revieweddr',
  'cpg_documentationcompliance',
  'cpg_ttpcompliance',
  'cpg_calltoaction',
  '_cpg_auditorname_value',
  '_cpg_doctorname_value',
  '_ownerid_value',
  'createdon',
];

// Independent of the current row set (which is capped at TOP_ROWS by default) — used only to
// build the filter-dropdown option lists from every matching record in the table, not just
// whichever ones happen to be loaded.
const OPTION_SELECT_FIELDS = ['cpg_ksa_dentalauditnotesid', 'cpg_paymenttype', 'cpg_specialty', 'cpg_doctornamedotcare', 'cpg_bu', '_ownerid_value', '_cpg_auditorname_value'];

const TOP_ROWS = 5000;
const FILTER_DEBOUNCE_MS = 300;

// The generated model exposes the Owner column as `ownerid` (no underscore), but that's a
// navigation-property name — $select silently drops it (no data, no error) since Web API only
// returns navigation properties via $expand. The real scalar foreign-key property is
// `_ownerid_value`, same convention as every other lookup; matches the legacy web resource.
type WithOwnerLookup = { _ownerid_value?: string };

function odEsc(v: string): string {
  return v.replace(/'/g, "''");
}

// Free-text choice fields (Specialty, Doctor, Business Unit) sometimes hold the same value typed
// with different casing — collapses them into one option, keyed by lowercase so both the option
// list and its filter matching treat them as identical.
function dedupeCaseInsensitive(map: Map<string, string>, raw: string) {
  const key = raw.trim().toLowerCase();
  if (key && !map.has(key)) map.set(key, raw.trim());
}

type Option = { value: string; label: string };

interface FilterOptions {
  paymentTypes: Option[];
  owners: Option[];
  auditors: Option[];
  specialties: Option[];
  doctors: Option[];
  businessUnits: Option[];
}

const EMPTY_OPTIONS: FilterOptions = {
  paymentTypes: [],
  owners: [],
  auditors: [],
  specialties: [],
  doctors: [],
  businessUnits: [],
};

function sortedByLabel(map: Map<string, string>): Option[] {
  return Array.from(map.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

// Filter-dropdown options survive leaving and returning to the page; Refresh Data reloads them.
let cachedOptions: FilterOptions | null = null;

const ENTITY_SET = 'cpg_ksa_dentalauditnoteses';
const ENTITY_LOGICAL_NAME = 'cpg_ksa_dentalauditnotes';
// FetchXML twin of BASE_FILTER.
const BASE_FETCH_CONDITIONS = '<condition attribute="statecode" operator="eq" value="0"/>';
const FORMATTED = '@OData.Community.Display.V1.FormattedValue';

function distinctRows(attribute: string) {
  return fetchDistinctValues(ENTITY_SET, ENTITY_LOGICAL_NAME, attribute, BASE_FETCH_CONDITIONS);
}

function distinctText(attribute: string) {
  return async () => {
    const map = new Map<string, string>();
    (await distinctRows(attribute)).forEach((r) => {
      const v = r[attribute];
      if (typeof v === 'string' && v) dedupeCaseInsensitive(map, v);
    });
    return sortedByLabel(map);
  };
}

// Lookups come back as `_<attr>_value` plus the display name in its FormattedValue annotation, so
// no separate users download is needed.
function distinctLookup(attribute: string) {
  return async () => {
    const key = `_${attribute}_value`;
    const map = new Map<string, string>();
    (await distinctRows(attribute)).forEach((r) => {
      const id = r[key];
      if (typeof id === 'string' && id) map.set(id, (r[`${key}${FORMATTED}`] as string | undefined) || id);
    });
    return sortedByLabel(map);
  };
}

const DISTINCT_LOADERS: Record<keyof FilterOptions, () => Promise<Option[]>> = {
  paymentTypes: distinctText('cpg_paymenttype'),
  specialties: distinctText('cpg_specialty'),
  doctors: distinctText('cpg_doctornamedotcare'),
  businessUnits: distinctText('cpg_bu'),
  owners: distinctLookup('ownerid'),
  auditors: distinctLookup('cpg_auditorname'),
};

// Fallback when the distinct queries fail: download every matching record (narrow select) and
// build the options client-side. Slow on a large table, but always works.
async function loadOptionsFullScan(): Promise<FilterOptions> {
  const [optionRows, usersResult] = await Promise.all([
    fetchAllPages<Cpg_ksa_dentalauditnoteses>((skipToken) =>
      Cpg_ksa_dentalauditnotesesService.getAll({ select: OPTION_SELECT_FIELDS, filter: BASE_FILTER, maxPageSize: 5000, skipToken }),
    ),
    fetchAllPages((skipToken) => SystemusersService.getAll({ select: ['systemuserid', 'fullname'], maxPageSize: 5000, skipToken })),
  ]);

  const userNameById = new Map(usersResult.filter((u) => u.fullname).map((u) => [u.systemuserid, u.fullname!]));

  const paymentTypeMap = new Map<string, string>();
  const ownerMap = new Map<string, string>();
  const auditorMap = new Map<string, string>();
  const specialtyMap = new Map<string, string>();
  const doctorMap = new Map<string, string>();
  const businessUnitMap = new Map<string, string>();

  optionRows.forEach((r) => {
    if (r.cpg_paymenttype) dedupeCaseInsensitive(paymentTypeMap, r.cpg_paymenttype);
    if (r.cpg_specialty) dedupeCaseInsensitive(specialtyMap, r.cpg_specialty);
    if (r.cpg_doctornamedotcare) dedupeCaseInsensitive(doctorMap, r.cpg_doctornamedotcare);
    if (r.cpg_bu) dedupeCaseInsensitive(businessUnitMap, r.cpg_bu);
    const ownerId = (r as WithOwnerLookup)._ownerid_value;
    if (ownerId) ownerMap.set(ownerId, userNameById.get(ownerId) || ownerId);
    if (r._cpg_auditorname_value) auditorMap.set(r._cpg_auditorname_value, userNameById.get(r._cpg_auditorname_value) || r._cpg_auditorname_value);
  });

  return {
    paymentTypes: sortedByLabel(paymentTypeMap),
    owners: sortedByLabel(ownerMap),
    auditors: sortedByLabel(auditorMap),
    specialties: sortedByLabel(specialtyMap),
    doctors: sortedByLabel(doctorMap),
    businessUnits: sortedByLabel(businessUnitMap),
  };
}

function buildDateRangeFilter(field: string, fromV: string, toV: string, clockTime = false): string {
  if (!fromV && !toV) return '';
  const lower = fromV && toV ? fromV : fromV || toV;
  const upper = fromV && toV ? toV : fromV || toV;
  return clockTime ? clockDayRangeFilter(field, lower, upper) : localDayRangeFilter(field, lower, upper);
}

interface FilterState {
  search: string;
  auditStatusFilter: string;
  paymentTypeFilter: string;
  docComplianceFilter: string;
  ttpComplianceFilter: string;
  owners: Set<string>;
  auditors: Set<string>;
  specialties: Set<string>;
  doctors: Set<string>;
  businessUnits: Set<string>;
  examDateFrom: string;
  examDateTo: string;
  auditDateFrom: string;
  auditDateTo: string;
}

function buildODataFilter(f: FilterState): string {
  const parts: string[] = [];
  const q = f.search.trim();
  if (q) {
    const qq = odEsc(q);
    parts.push(
      `(contains(cpg_patientname,'${qq}') or contains(cpg_mobilenumber,'${qq}') or contains(cpg_doctornamedotcare,'${qq}') or contains(cpg_specialty,'${qq}'))`,
    );
  }
  if (f.auditStatusFilter === 'yes') parts.push("(cpg_auditdate ne null or contains(cpg_filereviewed,'Yes'))");
  else if (f.auditStatusFilter === 'no') parts.push("(cpg_auditdate eq null and not contains(cpg_filereviewed,'Yes'))");
  // Dataverse's default collation is case-insensitive, but `eq` doesn't ignore stray spaces in
  // the free-text values, so `contains` is used; the exact trimmed match is re-applied
  // client-side. tolower() isn't an option — this environment rejects it (0x8006088a).
  if (f.paymentTypeFilter) parts.push(`contains(cpg_paymenttype,'${odEsc(f.paymentTypeFilter)}')`);
  if (f.docComplianceFilter) parts.push(`cpg_documentationcompliance eq ${f.docComplianceFilter}`);
  if (f.ttpComplianceFilter) parts.push(`cpg_ttpcompliance eq ${f.ttpComplianceFilter}`);
  if (f.owners.size) parts.push(`(${Array.from(f.owners).map((x) => `_ownerid_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.auditors.size) parts.push(`(${Array.from(f.auditors).map((x) => `_cpg_auditorname_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.specialties.size) parts.push(`(${Array.from(f.specialties).map((x) => `contains(cpg_specialty,'${odEsc(x)}')`).join(' or ')})`);
  if (f.doctors.size) parts.push(`(${Array.from(f.doctors).map((x) => `contains(cpg_doctornamedotcare,'${odEsc(x)}')`).join(' or ')})`);
  if (f.businessUnits.size) parts.push(`(${Array.from(f.businessUnits).map((x) => `contains(cpg_bu,'${odEsc(x)}')`).join(' or ')})`);
  const examRange = buildDateRangeFilter('cpg_date', f.examDateFrom, f.examDateTo, true);
  if (examRange) parts.push(examRange);
  const auditRange = buildDateRangeFilter('cpg_auditdate', f.auditDateFrom, f.auditDateTo);
  if (auditRange) parts.push(auditRange);
  return parts.join(' and ');
}

type SortKey = 'cpg_patientname' | 'cpg_filenumberpatientid' | 'cpg_doctornamedotcare' | 'cpg_specialty' | 'cpg_date' | 'auditStatus';

function isAudited(r: Cpg_ksa_dentalauditnoteses): boolean {
  return !!(r.cpg_auditdate || (r.cpg_filereviewed && r.cpg_filereviewed.includes('Yes')));
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

const SORT_ACCESSORS: Record<SortKey, (r: Cpg_ksa_dentalauditnoteses) => string> = {
  cpg_patientname: (r) => r.cpg_patientname || '',
  cpg_filenumberpatientid: (r) => r.cpg_filenumberpatientid || '',
  cpg_doctornamedotcare: (r) => r.cpg_doctornamedotcare || '',
  cpg_specialty: (r) => r.cpg_specialty || '',
  cpg_date: (r) => r.cpg_date || '',
  auditStatus: (r) => (isAudited(r) ? '1' : '0'),
};

export function KsaDentalList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_ksa_dentalauditnotesesService.getAll({ select: SELECT_FIELDS, filter: BASE_FILTER, orderBy: ['cpg_date desc'], top: TOP_ROWS, skipToken }),
  );

  const [search, setSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('');
  const [docComplianceFilter, setDocComplianceFilter] = useState('');
  const [ttpComplianceFilter, setTtpComplianceFilter] = useState('');
  const [owners, setOwners] = useState<Set<string>>(new Set());
  const [auditors, setAuditors] = useState<Set<string>>(new Set());
  const [examDateFrom, setExamDateFrom] = useState('');
  const [examDateTo, setExamDateTo] = useState('');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [specialties, setSpecialties] = useState<Set<string>>(new Set());
  const [doctors, setDoctors] = useState<Set<string>>(new Set());
  const [businessUnits, setBusinessUnits] = useState<Set<string>>(new Set());

  const [sortKey, setSortKey] = useState<SortKey>('cpg_date');
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const toast = useToast();
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const today = localDateKey();

  // Filter-dropdown option lists: always computed from every matching record in the table, not
  // just the TOP_ROWS default snapshot — otherwise older records outside that snapshot would
  // silently vanish from the dropdowns as soon as the table grows past TOP_ROWS. Each list is a
  // server-side distinct query and fills in as soon as its own query returns.
  const [options, setOptions] = useState<FilterOptions>(() => cachedOptions ?? EMPTY_OPTIONS);

  useEffect(() => {
    // First visit after a previous one reuses the cache; Refresh Data (refreshTick > 0) reloads.
    if (refreshTick === 0 && cachedOptions) return;
    let cancelled = false;
    (async () => {
      try {
        const loaded = { ...EMPTY_OPTIONS };
        await Promise.all(
          (Object.keys(DISTINCT_LOADERS) as (keyof FilterOptions)[]).map(async (key) => {
            const list = await DISTINCT_LOADERS[key]();
            loaded[key] = list;
            if (!cancelled) setOptions((prev) => ({ ...prev, [key]: list }));
          }),
        );
        cachedOptions = loaded;
      } catch (distinctErr) {
        console.warn('Distinct filter-option queries failed; falling back to a full table scan.', distinctErr);
        try {
          const full = await loadOptionsFullScan();
          cachedOptions = full;
          if (!cancelled) setOptions(full);
        } catch (err) {
          if (!cancelled) toast('Load failed', err instanceof Error ? err.message : 'Could not load filter options.', 'alert');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  const [serverFilteredRows, setServerFilteredRows] = useState<Cpg_ksa_dentalauditnoteses[] | null>(null);
  const [filtering, setFiltering] = useState(false);

  const oDataExtraFilter = useMemo(
    () =>
      buildODataFilter({
        search,
        auditStatusFilter,
        paymentTypeFilter,
        docComplianceFilter,
        ttpComplianceFilter,
        owners,
        auditors,
        specialties,
        doctors,
        businessUnits,
        examDateFrom,
        examDateTo,
        auditDateFrom,
        auditDateTo,
      }),
    [search, auditStatusFilter, paymentTypeFilter, docComplianceFilter, ttpComplianceFilter, owners, auditors, specialties, doctors, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo],
  );

  useEffect(() => {
    if (!oDataExtraFilter) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setServerFilteredRows(null);
      setFiltering(false);
      return;
    }
    let cancelled = false;
    setFiltering(true);
    const handle = setTimeout(async () => {
      try {
        const combinedFilter = `${BASE_FILTER} and ${oDataExtraFilter}`;
        const result = await fetchAllPages<Cpg_ksa_dentalauditnoteses>((skipToken) =>
          Cpg_ksa_dentalauditnotesesService.getAll({ select: SELECT_FIELDS, filter: combinedFilter, orderBy: ['cpg_date desc'], maxPageSize: 5000, skipToken }),
        );
        if (!cancelled) setServerFilteredRows(result);
      } catch (err) {
        if (!cancelled) {
          toast('Filter fetch failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
          setServerFilteredRows(null);
        }
      } finally {
        if (!cancelled) setFiltering(false);
      }
    }, FILTER_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [oDataExtraFilter, refreshTick, toast]);

  const sourceRows = serverFilteredRows ?? rows;
  const dataLoading = loading || filtering;

  function handleRefresh() {
    reload();
    setRefreshTick((t) => t + 1);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let audited = 0;
    let pending = 0;
    const result = sourceRows.filter((r) => {
      const matchesSearch =
        !q || [r.cpg_patientname, r.cpg_mobilenumber, r.cpg_doctornamedotcare, r.cpg_specialty].filter(Boolean).some((v) => v!.toLowerCase().includes(q));
      const audit = isAudited(r);
      const matchesAudit = !auditStatusFilter || (auditStatusFilter === 'yes' ? audit : !audit);
      const matchesPayment = !paymentTypeFilter || (r.cpg_paymenttype || '').trim().toLowerCase() === paymentTypeFilter;
      const matchesDocCompliance = !docComplianceFilter || String(r.cpg_documentationcompliance) === docComplianceFilter;
      const matchesTtpCompliance = !ttpComplianceFilter || String(r.cpg_ttpcompliance) === ttpComplianceFilter;
      const matchesOwner = owners.size === 0 || owners.has((r as WithOwnerLookup)._ownerid_value || '');
      const matchesAuditor = auditors.size === 0 || auditors.has(r._cpg_auditorname_value || '');
      const matchesSpecialty = specialties.size === 0 || specialties.has((r.cpg_specialty || '').trim().toLowerCase());
      const matchesDoctor = doctors.size === 0 || (!!r.cpg_doctornamedotcare && doctors.has(r.cpg_doctornamedotcare.trim().toLowerCase()));
      const matchesBusinessUnit = businessUnits.size === 0 || businessUnits.has((r.cpg_bu || '').trim().toLowerCase());
      const matchesExamDate = !(examDateFrom || examDateTo) || (!!r.cpg_date && dateInRange(clockDateKey(r.cpg_date), examDateFrom, examDateTo));
      const matchesAuditDate = !(auditDateFrom || auditDateTo) || (!!r.cpg_auditdate && dateInRange(localDateKey(r.cpg_auditdate), auditDateFrom, auditDateTo));
      const ok =
        matchesSearch &&
        matchesAudit &&
        matchesPayment &&
        matchesDocCompliance &&
        matchesTtpCompliance &&
        matchesOwner &&
        matchesAuditor &&
        matchesSpecialty &&
        matchesDoctor &&
        matchesBusinessUnit &&
        matchesExamDate &&
        matchesAuditDate;
      if (ok) {
        if (audit) audited++;
        else pending++;
      }
      return ok;
    });
    return { rows: result, audited, pending };
  }, [sourceRows, search, auditStatusFilter, paymentTypeFilter, docComplianceFilter, ttpComplianceFilter, owners, auditors, specialties, doctors, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo]);

  const sorted = useMemo(() => {
    const accessor = SORT_ACCESSORS[sortKey];
    return filtered.rows.slice().sort((a, b) => {
      const va = accessor(a);
      const vb = accessor(b);
      return va < vb ? -sortDir : va > vb ? sortDir : 0;
    });
  }, [filtered.rows, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function resetFilters() {
    setSearch('');
    setAuditStatusFilter('');
    setPaymentTypeFilter('');
    setDocComplianceFilter('');
    setTtpComplianceFilter('');
    setOwners(new Set());
    setAuditors(new Set());
    setExamDateFrom('');
    setExamDateTo('');
    setAuditDateFrom('');
    setAuditDateTo('');
    setSpecialties(new Set());
    setDoctors(new Set());
    setBusinessUnits(new Set());
    setPage(1);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortKey(key);
      setSortDir(1);
    }
  }

  const selectedRecord = selectedId ? sourceRows.find((r) => r.cpg_ksa_dentalauditnotesid === selectedId) || null : null;

  function toggleRowSelected(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAllOnPage(checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      pageRows.forEach((r) => {
        if (checked) next.add(r.cpg_ksa_dentalauditnotesid);
        else next.delete(r.cpg_ksa_dentalauditnotesid);
      });
      return next;
    });
  }

  async function handleAssign(user: { id: string; label: string }) {
    const ids = Array.from(selectedIds);
    const results = await Promise.all(
      ids.map((id) =>
        Cpg_ksa_dentalauditnotesesService.update(
          id,
          { 'ownerid@odata.bind': `/systemusers(${user.id})` } as unknown as Partial<Omit<Cpg_ksa_dentalauditnotesesBase, 'cpg_ksa_dentalauditnotesid'>>,
        ),
      ),
    );
    const success = results.filter((r) => r.success).length;
    const fail = results.length - success;
    toast('Assigned', `Assigned ${success} record${success === 1 ? '' : 's'} to ${user.label}.${fail ? ` (${fail} failed)` : ''}`, fail ? 'alert' : 'success');
    setAssignModalOpen(false);
    setSelectedIds(new Set());
    handleRefresh();
  }

  async function handleExport() {
    setExporting(true);
    try {
      const count = await exportKsaDentalToExcel(sorted);
      toast('Exported', `Exported ${count.toLocaleString()} records.`, 'success');
    } catch (err) {
      toast('Export failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="oa-page">
      <div className="oa-card">
        <div className="oa-card-head">
          <span>Filter &amp; Search</span>
          <span className="oa-count-tag">{filtered.rows.length.toLocaleString()} records</span>
          <button className="oa-rst-btn" onClick={resetFilters} disabled={exporting}>✕ Reset Filters</button>
        </div>
        <fieldset className="oa-filters-grid" disabled={exporting}>
          <div className="oa-f-col srch">
            <label className="oa-f-lbl">Search</label>
            <input className="oa-inp" placeholder="Patient, mobile, doctor, specialty…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Audit Status</label>
            <select className="oa-sel" value={auditStatusFilter} onChange={(e) => { setAuditStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="yes">✓ Audited</option>
              <option value="no">⏳ Pending</option>
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Payment Type</label>
            <select className="oa-sel" value={paymentTypeFilter} onChange={(e) => { setPaymentTypeFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              {options.paymentTypes.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">TTP Compliance</label>
            <select className="oa-sel" value={ttpComplianceFilter} onChange={(e) => { setTtpComplianceFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="true">✓ Yes</option>
              <option value="false">✗ No</option>
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Doc Compliance</label>
            <select className="oa-sel" value={docComplianceFilter} onChange={(e) => { setDocComplianceFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="true">✓ Yes</option>
              <option value="false">✗ No</option>
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Owner</label>
            <MultiCheckFilter disabled={exporting} options={options.owners} selected={owners} onChange={(s) => { setOwners(s); setPage(1); }} placeholder="All Owners" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Auditor Name</label>
            <MultiCheckFilter disabled={exporting} options={options.auditors} selected={auditors} onChange={(s) => { setAuditors(s); setPage(1); }} placeholder="All Auditors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Specialty</label>
            <MultiCheckFilter disabled={exporting} options={options.specialties} selected={specialties} onChange={(s) => { setSpecialties(s); setPage(1); }} placeholder="All Specialties" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Doctor Name</label>
            <MultiCheckFilter disabled={exporting} options={options.doctors} selected={doctors} onChange={(s) => { setDoctors(s); setPage(1); }} placeholder="All Doctors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Business Unit</label>
            <MultiCheckFilter disabled={exporting} options={options.businessUnits} selected={businessUnits} onChange={(s) => { setBusinessUnits(s); setPage(1); }} placeholder="All Units" />
          </div>
          <div className="oa-f-col range">
            <label className="oa-f-lbl">Examination Date Range</label>
            <div className="oa-date-range">
              <input type="date" className="oa-inp" max={today} value={examDateFrom} onChange={(e) => { setExamDateFrom(e.target.value); setPage(1); }} />
              <input type="date" className="oa-inp" min={examDateFrom || undefined} max={today} disabled={!examDateFrom} value={examDateTo} onChange={(e) => { setExamDateTo(e.target.value); setPage(1); }} />
            </div>
          </div>
          <div className="oa-f-col range">
            <label className="oa-f-lbl">Audit Date Range</label>
            <div className="oa-date-range">
              <input type="date" className="oa-inp" max={today} value={auditDateFrom} onChange={(e) => { setAuditDateFrom(e.target.value); setPage(1); }} />
              <input type="date" className="oa-inp" min={auditDateFrom || undefined} max={today} disabled={!auditDateFrom} value={auditDateTo} onChange={(e) => { setAuditDateTo(e.target.value); setPage(1); }} />
            </div>
          </div>
        </fieldset>
      </div>

      <div className="oa-card">
        <div className="oa-card-head" style={{ marginBottom: 12 }}>Summary</div>
        <div className="oa-summary-row">
          <div className="oa-stat total"><div className="sv">{filtered.rows.length.toLocaleString()}</div><div className="sl">Total</div></div>
          <div className="oa-stat audited"><div className="sv">{filtered.audited.toLocaleString()}</div><div className="sl">Audited</div></div>
          <div className="oa-stat pending"><div className="sv">{filtered.pending.toLocaleString()}</div><div className="sl">Pending</div></div>
        </div>
      </div>

      <div className="oa-card">
        <div className="oa-toolbar">
          <div className="oa-toolbar-left">
            Visit List
            <button className="oa-refresh-btn" onClick={handleRefresh} disabled={dataLoading || exporting}>
              {dataLoading ? <Loader inline size="small" label="Refreshing…" /> : '↻ Refresh Data'}
            </button>
            <button
              className="oa-refresh-btn"
              onClick={handleExport}
              disabled={exporting || dataLoading}
              title={dataLoading ? 'Waiting for data to finish refreshing…' : 'Export all currently filtered records and their Lost Opportunities to a single Excel sheet'}
            >
              {exporting ? <Loader inline size="small" label="Exporting…" /> : '⭳ Export to Excel'}
            </button>
          </div>
          <div className="oa-toolbar-right">
            <div className="oa-rows-pp">
              <label className="oa-f-lbl">Rows per page:</label>
              <select className="oa-sel" value={pageSize} onChange={(e) => { setPageSize(parseInt(e.target.value, 10)); setPage(1); }} style={{ width: 74 }}>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            <Pager page={currentPage} totalPages={totalPages} onChange={setPage} />
          </div>
        </div>

        {selectedIds.size > 0 && (
          <div className="oa-bulk-bar">
            <span style={{ fontWeight: 600 }}>{selectedIds.size} item{selectedIds.size === 1 ? '' : 's'} selected</span>
            <button className="oa-obtn light" onClick={() => setAssignModalOpen(true)}>Assign to User</button>
            <button className="oa-obtn ghost" onClick={() => setSelectedIds(new Set())}>Clear</button>
          </div>
        )}

        {error && <div className="alert-banner ab-warn"><span>⚠️</span><span>{error}</span></div>}

        {!error && (
          <>
          <TopScrollBar targetRef={tableWrapRef} />
          <div className="oa-table-wrap" ref={tableWrapRef}>
            <table className="oa-table">
              <thead>
                <tr>
                  <th className="oa-chk-cell">
                    <input
                      type="checkbox"
                      className="oa-chk-inp"
                      checked={pageRows.length > 0 && pageRows.every((r) => selectedIds.has(r.cpg_ksa_dentalauditnotesid))}
                      onChange={(e) => toggleAllOnPage(e.target.checked)}
                    />
                  </th>
                  <th className="sortable" onClick={() => toggleSort('cpg_date')}>Examination Date ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_patientname')}>Patient ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_filenumberpatientid')}>File No. ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_doctornamedotcare')}>Doctor ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_specialty')}>Specialty ↕</th>
                  <th>Account</th>
                  <th>Sub-Account</th>
                  <th>BU</th>
                  <th>Mobile</th>
                  <th>Payment</th>
                  <th>Doc Compliance</th>
                  <th>TTP Compliance</th>
                  <th>Call to Action</th>
                  <th className="sortable" onClick={() => toggleSort('auditStatus')}>Audit Status ↕</th>
                  <th style={{ width: 90, textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {dataLoading && (
                  <tr><td colSpan={16}><Loader label="Loading records…" /></td></tr>
                )}
                {!dataLoading && pageRows.length === 0 && (
                  <tr><td colSpan={16} style={{ textAlign: 'center', padding: 40, color: 'var(--dim)' }}>No records found.</td></tr>
                )}
                {!dataLoading &&
                  pageRows.map((r) => {
                    const audited = isAudited(r);
                    const isSelected = selectedIds.has(r.cpg_ksa_dentalauditnotesid);
                    return (
                      <tr key={r.cpg_ksa_dentalauditnotesid} className={isSelected ? 'selected' : undefined}>
                        <td className="oa-chk-cell">
                          <input
                            type="checkbox"
                            className="oa-chk-inp"
                            checked={isSelected}
                            onChange={(e) => toggleRowSelected(r.cpg_ksa_dentalauditnotesid, e.target.checked)}
                          />
                        </td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatClockDate(r.cpg_date)}</td>
                        <td style={{ fontWeight: 600 }}>{r.cpg_patientname || '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)', color: 'var(--gold-dark)' }}>{r.cpg_filenumberpatientid || '–'}</td>
                        <td>{r.cpg_doctornamedotcare || '–'}</td>
                        <td><span className="oa-badge blue">{r.cpg_specialty || '–'}</span></td>
                        <td><div className="oa-diag" title={r.cpg_account || ''}>{r.cpg_account || '–'}</div></td>
                        <td style={{ fontSize: 11, color: 'var(--muted)' }}>{r.cpg_subaccount || '–'}</td>
                        <td>{r.cpg_bu || '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>{r.cpg_mobilenumber || '–'}</td>
                        <td>{r.cpg_paymenttype || '–'}</td>
                        <td>{r.cpg_documentationcompliance == null ? '–' : r.cpg_documentationcompliance ? <span className="oa-badge green">✓ Yes</span> : <span className="oa-badge red">✗ No</span>}</td>
                        <td>{r.cpg_ttpcompliance == null ? '–' : r.cpg_ttpcompliance ? <span className="oa-badge green">✓ Yes</span> : <span className="oa-badge red">✗ No</span>}</td>
                        <td>{r.cpg_calltoaction != null ? Cpg_ksa_dentalauditnotesescpg_calltoaction[r.cpg_calltoaction] : '–'}</td>
                        <td>
                          {audited ? <span className="oa-badge green">✓ Audited</span> : <span className="oa-badge gray">⏳ Pending</span>}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button className={`oa-obtn${audited ? ' edit' : ''}`} onClick={() => setSelectedId(r.cpg_ksa_dentalauditnotesid)}>
                            {audited ? 'Edit' : 'Audit'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          </>
        )}
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <Pager page={currentPage} totalPages={totalPages} onChange={setPage} />
        </div>
      </div>

      {selectedRecord && (
        <KsaDentalAuditModal
          record={selectedRecord}
          onClose={() => setSelectedId(null)}
          onSaved={() => {
            setSelectedId(null);
            handleRefresh();
          }}
          onDeactivated={() => {
            setSelectedId(null);
            handleRefresh();
          }}
        />
      )}

      {assignModalOpen && (
        <AssignUserModal count={selectedIds.size} onClose={() => setAssignModalOpen(false)} onConfirm={handleAssign} />
      )}
    </div>
  );
}
