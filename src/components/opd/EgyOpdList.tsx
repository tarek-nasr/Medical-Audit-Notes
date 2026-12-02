import { useEffect, useMemo, useRef, useState } from 'react';
import { Cpg_egy_medicationauditnotesService } from '../../dataverse/services';
import type { Cpg_egy_medicationauditnotes, Cpg_egy_medicationauditnotesBase } from '../../generated/models/Cpg_egy_medicationauditnotesModel';
import { Cpg_egy_medicationauditnotescpg_aiaccuracy } from '../../generated/models/Cpg_egy_medicationauditnotesModel';
import { enumToOptions } from './enumOptions';
import { SystemusersService } from '../../dataverse/services';
import { BusinessunitsService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { fetchAllPages } from '../../utils/dataverse';
import { fetchDistinctValues } from '../../dataverse/crossEnv';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { TopScrollBar } from '../common/TopScrollBar';
import { Pager } from '../tables/Pager';
import { EgyOpdAuditModal } from './EgyOpdAuditModal';
import { AssignUserModal } from './AssignUserModal';
import { exportOpdToExcel } from './exportOpdExcel';
import { Loader } from '../common/Loader';
import { useToast } from '../Toast';
import { formatClockDate } from '../../utils/format';
import '../../styles/opd-audit.css';
import { clockDateKey, clockDayRangeFilter, localDateKey, localDayRangeFilter } from '../../utils/dates';

const BASE_FILTER = "cpg_diagnosis2 ne null and cpg_diagnosis2 ne '' and statecode eq 0";

// Narrows the payload to only what the list, its filters, the audit modal, and the Excel
// export actually read — with no $select, Dataverse returns every column on the table for
// every row across every page, which is by far the biggest cost once paging is unbounded.
const SELECT_FIELDS = [
  'cpg_egy_medicationauditnoteid',
  'cpg_patientname',
  'cpg_visit_id',
  'cpg_filenumberpatientid',
  'cpg_mobilenumber',
  'cpg_agerange',
  'cpg_gendername',
  'cpg_date',
  'cpg_doctornamedotcare',
  'cpg_specialtydotcare',
  'cpg_accounts',
  'cpg_subaccounts',
  'cpg_paymenttype',
  'cpg_filereviewed',
  'cpg_auditdate',
  'cpg_episodekey',
  'cpg_diagnosis2',
  'cpg_doctoremail',
  'cpg_specialtycode',
  'cpg_clvcount',
  'cpg_clvvalue',
  'cpg_cmpcount',
  '_cpg_auditorname_value',
  '_cpg_businessunit_value',
  '_cpg_doctorname_value',
  '_cpg_specialties_value',
  '_ownerid_value',
  '_cpg_riskfactor1_value',
  '_cpg_riskfactor2_value',
  '_cpg_screeningprograms_value',
  '_cpg_medicalteamscoe_value',
  '_createdby_value',
  'createdon',
  'cpg_finaldiagnosis',
  'cpg_nddiagnosis',
  'cpg_diagnosis',
  'cpg_visitstatus',
  'cpg_diseasestatus',
  'cpg_ttpstatus',
  'cpg_followuprequests',
  'cpg_comorbidities',
  'cpg_labfinding',
  'cpg_radfinding',
  'cpg_chiefcomplain',
  'cpg_riskfactor3',
  'cpg_accuratefile',
  'cpg_chiefcomplain2',
  'cpg_treatmentplanplanofcare',
  'cpg_allergy',
  'cpg_clinicalexamination',
  'cpg_history',
  'cpg_ttplane',
  'cpg_ttpleadsdatetocall',
  'cpg_recommendationforleakage',
  'cpg_leakagedatetocall',
  'cpg_servicesrequested',
  'cpg_servicesrequired',
  'cpg_documentation',
  'cpg_cpgcompliance',
  'cpg_servicesdone',
  'cpg_recommendationforcomprehensiveness',
  'cpg_comprehensivenessdatetocall',
  'cpg_recommendationforclinicalvariance',
  'cpg_clinicalvariancedatetocall',
  'cpg_opportunity',
  'cpg_wellness',
  'cpg_wellleadsdate',
  'cpg_serviceunjustified',
  'cpg_calltoaction',
  'cpg_auditnote',
  // AI Analyzer Data
  'cpg_chiefcomplainai',
  'cpg_clinicalexaminationai',
  'cpg_diagnosisai',
  'cpg_historyai',
  'cpg_treatmentplanai',
  'cpg_arabictreatmentplanai',
  'cpg_comorbiditiesai',
  'cpg_finaldiagnosisai',
  'cpg_nddiagnosisai',
  'cpg_icd10accuracyai',
  'cpg_aiaccuracy',
  'cpg_aidefect',
  'cpg_aireviewed',
  'cpg_emptyfile',
];

// Independent of the current row set (which is capped at TOP_ROWS by default) — used only to
// build the filter-dropdown option lists from every matching record in the table, not just
// whichever ones happen to be loaded.
const OPTION_SELECT_FIELDS = [
  'cpg_egy_medicationauditnoteid',
  'cpg_paymenttype',
  'cpg_specialtydotcare',
  'cpg_accounts',
  'cpg_doctornamedotcare',
  'cpg_diagnosis2',
  '_ownerid_value',
  '_cpg_auditorname_value',
  '_cpg_businessunit_value',
];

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

// Free-text choice fields (Payment Type, Specialty, Doctor, Account) sometimes hold the same
// value typed with different casing (e.g. "Cash" vs "cash") — collapses them into one option,
// keyed by lowercase so both the option list and its filter matching treat them as identical.
function dedupeCaseInsensitive(map: Map<string, string>, raw: string) {
  const key = raw.trim().toLowerCase();
  if (key && !map.has(key)) map.set(key, raw.trim());
}

// Descriptions can contain commas themselves ("Hypertension (essential, primary)"), so only a
// comma followed by the next ICD code ("I10 -", "E11.71 -") starts a new entry.
const DIAGNOSIS_SEPARATOR = /\s*,\s*(?=[A-Z]\d[0-9A-Z](?:\.[0-9A-Z]{1,4})?\s*-)/;

// cpg_diagnosis2 holds a comma-separated list of "CODE - Description" entries; each one becomes
// its own option.
function addDiagnoses(map: Map<string, string>, raw: string) {
  raw.split(DIAGNOSIS_SEPARATOR).forEach((seg) => {
    const code = seg.trim();
    if (code) map.set(code, code);
  });
}

type Option = { value: string; label: string };

interface FilterOptions {
  paymentTypes: Option[];
  owners: Option[];
  auditors: Option[];
  specialties: Option[];
  doctors: Option[];
  accounts: Option[];
  diagnoses: Option[];
  businessUnits: Option[];
}

const EMPTY_OPTIONS: FilterOptions = {
  paymentTypes: [],
  owners: [],
  auditors: [],
  specialties: [],
  doctors: [],
  accounts: [],
  diagnoses: [],
  businessUnits: [],
};

function sortedByLabel(map: Map<string, string>): Option[] {
  return Array.from(map.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

function sortedByValue(map: Map<string, string>): Option[] {
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([value, label]) => ({ value, label }));
}

// Filter-dropdown options survive leaving and returning to the page; Refresh Data reloads them.
let cachedOptions: FilterOptions | null = null;

const ENTITY_SET = 'cpg_egy_medicationauditnotes';
const ENTITY_LOGICAL_NAME = 'cpg_egy_medicationauditnote';
// FetchXML twin of BASE_FILTER. Dataverse stores empty strings as null, so not-null also covers
// the OData `ne ''` clause.
const BASE_FETCH_CONDITIONS =
  '<condition attribute="cpg_diagnosis2" operator="not-null"/><condition attribute="statecode" operator="eq" value="0"/>';
const FORMATTED = '@OData.Community.Display.V1.FormattedValue';

function distinctText(attribute: string, build: (map: Map<string, string>, raw: string) => void, sort: (map: Map<string, string>) => Option[]) {
  return async () => {
    const rows = await fetchDistinctValues(ENTITY_SET, ENTITY_LOGICAL_NAME, attribute, BASE_FETCH_CONDITIONS);
    const map = new Map<string, string>();
    rows.forEach((r) => {
      const v = r[attribute];
      if (typeof v === 'string' && v) build(map, v);
    });
    return sort(map);
  };
}

// Lookups come back as `_<attr>_value` plus the display name in its FormattedValue annotation, so
// no separate users/business-units download is needed.
function distinctLookup(attribute: string) {
  return async () => {
    const rows = await fetchDistinctValues(ENTITY_SET, ENTITY_LOGICAL_NAME, attribute, BASE_FETCH_CONDITIONS);
    const key = `_${attribute}_value`;
    const map = new Map<string, string>();
    rows.forEach((r) => {
      const id = r[key];
      if (typeof id === 'string' && id) map.set(id, (r[`${key}${FORMATTED}`] as string | undefined) || id);
    });
    return sortedByLabel(map);
  };
}

const DISTINCT_LOADERS: Record<keyof FilterOptions, () => Promise<Option[]>> = {
  paymentTypes: distinctText('cpg_paymenttype', dedupeCaseInsensitive, sortedByLabel),
  specialties: distinctText('cpg_specialtydotcare', dedupeCaseInsensitive, sortedByLabel),
  accounts: distinctText('cpg_accounts', dedupeCaseInsensitive, sortedByLabel),
  doctors: distinctText('cpg_doctornamedotcare', dedupeCaseInsensitive, sortedByLabel),
  diagnoses: distinctText('cpg_diagnosis2', addDiagnoses, sortedByValue),
  owners: distinctLookup('ownerid'),
  auditors: distinctLookup('cpg_auditorname'),
  businessUnits: distinctLookup('cpg_businessunit'),
};
const OPTION_KEYS = Object.keys(DISTINCT_LOADERS) as (keyof FilterOptions)[];

// Fallback when the distinct queries fail: download every matching record (narrow select) and
// build the options client-side. Slow on a large table, but always works.
async function loadOptionsFullScan(): Promise<FilterOptions> {
  // The SDK never resolves OData FormattedValue annotations onto the generated "xxxname"
  // companion properties for this entity (some, like cpg_auditornamename/owneridname, aren't
  // even selectable and error the request outright) — so owner/auditor/business-unit display
  // names are resolved via small client-side joins against their own referenced tables instead.
  const [optionRows, usersResult, businessUnitsResult] = await Promise.all([
    fetchAllPages<Cpg_egy_medicationauditnotes>((skipToken) =>
      Cpg_egy_medicationauditnotesService.getAll({ select: OPTION_SELECT_FIELDS, filter: BASE_FILTER, maxPageSize: 5000, skipToken }),
    ),
    fetchAllPages((skipToken) =>
      SystemusersService.getAll({ select: ['systemuserid', 'fullname'], maxPageSize: 5000, skipToken }),
    ),
    fetchAllPages((skipToken) =>
      BusinessunitsService.getAll({ select: ['businessunitid', 'name'], maxPageSize: 5000, skipToken }),
    ),
  ]);

  const userNameById = new Map(usersResult.filter((u) => u.fullname).map((u) => [u.systemuserid, u.fullname!]));
  const businessUnitNameById = new Map(businessUnitsResult.map((b) => [b.businessunitid, b.name]));

  const paymentTypeMap = new Map<string, string>();
  const ownerMap = new Map<string, string>();
  const auditorMap = new Map<string, string>();
  const specialtyMap = new Map<string, string>();
  const doctorMap = new Map<string, string>();
  const accountMap = new Map<string, string>();
  const diagnosisMap = new Map<string, string>();
  const businessUnitMap = new Map<string, string>();

  optionRows.forEach((r) => {
    if (r.cpg_paymenttype) dedupeCaseInsensitive(paymentTypeMap, r.cpg_paymenttype);
    if (r.cpg_specialtydotcare) dedupeCaseInsensitive(specialtyMap, r.cpg_specialtydotcare);
    if (r.cpg_accounts) dedupeCaseInsensitive(accountMap, r.cpg_accounts);
    if (r.cpg_doctornamedotcare) dedupeCaseInsensitive(doctorMap, r.cpg_doctornamedotcare);
    const ownerId = (r as WithOwnerLookup)._ownerid_value;
    if (ownerId) ownerMap.set(ownerId, userNameById.get(ownerId) || ownerId);
    if (r._cpg_auditorname_value) auditorMap.set(r._cpg_auditorname_value, userNameById.get(r._cpg_auditorname_value) || r._cpg_auditorname_value);
    if (r._cpg_businessunit_value) businessUnitMap.set(r._cpg_businessunit_value, businessUnitNameById.get(r._cpg_businessunit_value) || r._cpg_businessunit_value);
    if (r.cpg_diagnosis2) addDiagnoses(diagnosisMap, r.cpg_diagnosis2);
  });

  return {
    paymentTypes: sortedByLabel(paymentTypeMap),
    owners: sortedByLabel(ownerMap),
    auditors: sortedByLabel(auditorMap),
    specialties: sortedByLabel(specialtyMap),
    doctors: sortedByLabel(doctorMap),
    accounts: sortedByLabel(accountMap),
    diagnoses: sortedByValue(diagnosisMap),
    businessUnits: sortedByLabel(businessUnitMap),
  };
}

// Mirrors dateInRange's semantics for the server-side OData filter: only From set → exact date
// only; only To set → exact date only; both set → inclusive range. clockTime picks how a day is
// matched — see utils/dates.ts.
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
  aiAccuracyFilter: string;
  aiReviewedFilter: string;
  emptyFileFilter: string;
  owners: Set<string>;
  auditors: Set<string>;
  specialties: Set<string>;
  doctors: Set<string>;
  accounts: Set<string>;
  diagnoses: Set<string>;
  businessUnits: Set<string>;
  examDateFrom: string;
  examDateTo: string;
  auditDateFrom: string;
  auditDateTo: string;
}

// Builds the extra (non-base) OData $filter clause from the current filter selections, so
// filtering can run against the complete matching table on the server — not just the
// TOP_ROWS default snapshot held in memory. Mirrors the legacy web resource's
// buildODataFilter()/applyFiltersLocal() predicates field-for-field.
function buildODataFilter(f: FilterState): string {
  const parts: string[] = [];
  const q = f.search.trim();
  if (q) {
    const qq = odEsc(q);
    parts.push(
      `(contains(cpg_patientname,'${qq}') or contains(cpg_visit_id,'${qq}') or contains(cpg_mobilenumber,'${qq}') or contains(cpg_doctornamedotcare,'${qq}') or contains(cpg_specialtydotcare,'${qq}') or contains(cpg_diagnosis2,'${qq}') or contains(cpg_accounts,'${qq}'))`,
    );
  }
  if (f.auditStatusFilter === 'yes') parts.push("(cpg_auditdate ne null or contains(cpg_filereviewed,'Yes'))");
  else if (f.auditStatusFilter === 'no') parts.push("(cpg_auditdate eq null and not contains(cpg_filereviewed,'Yes'))");
  // Payment Type/Specialty/Doctor/Account values are free text and often the same choice
  // entered with different casing (e.g. "Cash" and "cash"); options are deduplicated
  // case-insensitively and the filter values are lowercased and trimmed. Dataverse's default
  // collation is case-insensitive, but `eq` doesn't ignore stray spaces ("Pulmonary medicine "
  // in some BUs), so `contains` is used; the exact trimmed match is re-applied client-side.
  // tolower() isn't an option — this environment rejects it (0x8006088a).
  if (f.paymentTypeFilter) parts.push(`contains(cpg_paymenttype,'${odEsc(f.paymentTypeFilter)}')`);
  if (f.aiAccuracyFilter) parts.push(`cpg_aiaccuracy eq ${parseInt(f.aiAccuracyFilter, 10)}`);
  // "No" also covers records where AI Reviewed was never set.
  if (f.aiReviewedFilter === 'yes') parts.push('cpg_aireviewed eq true');
  else if (f.aiReviewedFilter === 'no') parts.push('(cpg_aireviewed eq false or cpg_aireviewed eq null)');
  if (f.emptyFileFilter === 'yes') parts.push('cpg_emptyfile eq true');
  else if (f.emptyFileFilter === 'no') parts.push('(cpg_emptyfile eq false or cpg_emptyfile eq null)');
  if (f.owners.size) parts.push(`(${Array.from(f.owners).map((x) => `_ownerid_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.auditors.size) parts.push(`(${Array.from(f.auditors).map((x) => `_cpg_auditorname_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.specialties.size) parts.push(`(${Array.from(f.specialties).map((x) => `contains(cpg_specialtydotcare,'${odEsc(x)}')`).join(' or ')})`);
  if (f.doctors.size) parts.push(`(${Array.from(f.doctors).map((x) => `contains(cpg_doctornamedotcare,'${odEsc(x)}')`).join(' or ')})`);
  if (f.accounts.size) parts.push(`(${Array.from(f.accounts).map((x) => `contains(cpg_accounts,'${odEsc(x)}')`).join(' or ')})`);
  if (f.diagnoses.size) parts.push(`(${Array.from(f.diagnoses).map((x) => `contains(cpg_diagnosis2,'${odEsc(x)}')`).join(' or ')})`);
  if (f.businessUnits.size) parts.push(`(${Array.from(f.businessUnits).map((x) => `_cpg_businessunit_value eq '${odEsc(x)}'`).join(' or ')})`);
  const examRange = buildDateRangeFilter('cpg_date', f.examDateFrom, f.examDateTo, true);
  if (examRange) parts.push(examRange);
  const auditRange = buildDateRangeFilter('cpg_auditdate', f.auditDateFrom, f.auditDateTo);
  if (auditRange) parts.push(auditRange);
  return parts.join(' and ');
}

type SortKey = 'cpg_patientname' | 'cpg_filenumberpatientid' | 'cpg_doctornamedotcare' | 'cpg_specialtydotcare' | 'cpg_date' | 'auditStatus';

function isAudited(r: Cpg_egy_medicationauditnotes): boolean {
  return !!(r.cpg_auditdate || (r.cpg_filereviewed && r.cpg_filereviewed.includes('Yes')));
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

const SORT_ACCESSORS: Record<SortKey, (r: Cpg_egy_medicationauditnotes) => string> = {
  cpg_patientname: (r) => r.cpg_patientname || '',
  cpg_filenumberpatientid: (r) => r.cpg_filenumberpatientid || '',
  cpg_doctornamedotcare: (r) => r.cpg_doctornamedotcare || '',
  cpg_specialtydotcare: (r) => r.cpg_specialtydotcare || '',
  cpg_date: (r) => r.cpg_date || '',
  auditStatus: (r) => (isAudited(r) ? '1' : '0'),
};

export function EgyOpdList() {
  // Default view: the latest TOP_ROWS records only (fast, single request). Filters, once any
  // are active, run instead against the complete matching table via serverFilteredRows below.
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_egy_medicationauditnotesService.getAll({ select: SELECT_FIELDS, filter: BASE_FILTER, orderBy: ['cpg_date desc'], top: TOP_ROWS, skipToken }),
  );

  const [search, setSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('');
  const [aiAccuracyFilter, setAiAccuracyFilter] = useState('');
  const [aiReviewedFilter, setAiReviewedFilter] = useState('');
  const [emptyFileFilter, setEmptyFileFilter] = useState('');
  const [owners, setOwners] = useState<Set<string>>(new Set());
  const [auditors, setAuditors] = useState<Set<string>>(new Set());
  const [examDateFrom, setExamDateFrom] = useState('');
  const [examDateTo, setExamDateTo] = useState('');
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [specialties, setSpecialties] = useState<Set<string>>(new Set());
  const [doctors, setDoctors] = useState<Set<string>>(new Set());
  const [accounts, setAccounts] = useState<Set<string>>(new Set());
  const [diagnoses, setDiagnoses] = useState<Set<string>>(new Set());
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
  const [loadingOptions, setLoadingOptions] = useState<Set<keyof FilterOptions>>(() => new Set(cachedOptions ? [] : OPTION_KEYS));

  useEffect(() => {
    // First visit after a previous one reuses the cache; Refresh Data (refreshTick > 0) reloads.
    if (refreshTick === 0 && cachedOptions) return;
    let cancelled = false;
    const markLoaded = (keys: (keyof FilterOptions)[]) => {
      if (!cancelled) setLoadingOptions((prev) => new Set([...prev].filter((k) => !keys.includes(k))));
    };
    (async () => {
      const loaded = { ...EMPTY_OPTIONS };
      const failed: (keyof FilterOptions)[] = [];
      await Promise.all(
        OPTION_KEYS.map(async (key) => {
          try {
            const list = await DISTINCT_LOADERS[key]();
            loaded[key] = list;
            if (!cancelled) setOptions((prev) => ({ ...prev, [key]: list }));
            markLoaded([key]);
          } catch (distinctErr) {
            console.warn(`Distinct ${key} query failed; falling back to a full table scan.`, distinctErr);
            failed.push(key);
          }
        }),
      );
      // Only the lists whose distinct query failed wait on the (slow) full scan; the rest are
      // already showing.
      if (failed.length) {
        try {
          const full = await loadOptionsFullScan();
          failed.forEach((key) => { loaded[key] = full[key]; });
          if (!cancelled) setOptions((prev) => ({ ...prev, ...Object.fromEntries(failed.map((key) => [key, full[key]])) }));
        } catch (err) {
          if (!cancelled) toast('Load failed', err instanceof Error ? err.message : 'Could not load filter options.', 'alert');
          return;
        } finally {
          markLoaded(failed);
        }
      }
      cachedOptions = loaded;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  // Once any filter is active, re-fetch the complete matching set from the server (not just
  // TOP_ROWS) so filtering, sorting, and the summary counts reflect the whole table.
  const [serverFilteredRows, setServerFilteredRows] = useState<Cpg_egy_medicationauditnotes[] | null>(null);
  const [filtering, setFiltering] = useState(false);

  const oDataExtraFilter = useMemo(
    () =>
      buildODataFilter({
        search,
        auditStatusFilter,
        paymentTypeFilter,
        aiAccuracyFilter,
        aiReviewedFilter,
        emptyFileFilter,
        owners,
        auditors,
        specialties,
        doctors,
        accounts,
        diagnoses,
        businessUnits,
        examDateFrom,
        examDateTo,
        auditDateFrom,
        auditDateTo,
      }),
    [search, auditStatusFilter, paymentTypeFilter, aiAccuracyFilter, aiReviewedFilter, emptyFileFilter, owners, auditors, specialties, doctors, accounts, diagnoses, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo],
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
        const result = await fetchAllPages<Cpg_egy_medicationauditnotes>((skipToken) =>
          Cpg_egy_medicationauditnotesService.getAll({ select: SELECT_FIELDS, filter: combinedFilter, orderBy: ['cpg_date desc'], maxPageSize: 5000, skipToken }),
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

  // The complete server-filtered set once any filter is active; the TOP_ROWS default snapshot
  // otherwise. The existing client-side predicates below still re-apply on top of this (cheap,
  // and keeps behavior identical whichever source is active).
  const sourceRows = serverFilteredRows ?? rows;
  const dataLoading = loading || filtering;

  function handleRefresh() {
    reload();
    setLoadingOptions(new Set(OPTION_KEYS));
    setRefreshTick((t) => t + 1);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let audited = 0;
    let pending = 0;
    const result = sourceRows.filter((r) => {
      const matchesSearch =
        !q ||
        [r.cpg_patientname, r.cpg_visit_id, r.cpg_mobilenumber, r.cpg_doctornamedotcare, r.cpg_specialtydotcare, r.cpg_diagnosis2, r.cpg_accounts]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const audit = isAudited(r);
      const matchesAudit = !auditStatusFilter || (auditStatusFilter === 'yes' ? audit : !audit);
      const matchesPayment = !paymentTypeFilter || (r.cpg_paymenttype || '').trim().toLowerCase() === paymentTypeFilter;
      const matchesAiAccuracy = !aiAccuracyFilter || String(r.cpg_aiaccuracy ?? '') === aiAccuracyFilter;
      const matchesAiReviewed = !aiReviewedFilter || (aiReviewedFilter === 'yes' ? r.cpg_aireviewed === true : r.cpg_aireviewed !== true);
      const matchesEmptyFile = !emptyFileFilter || (emptyFileFilter === 'yes' ? r.cpg_emptyfile === true : r.cpg_emptyfile !== true);
      const matchesOwner = owners.size === 0 || owners.has((r as WithOwnerLookup)._ownerid_value || '');
      const matchesAuditor = auditors.size === 0 || auditors.has(r._cpg_auditorname_value || '');
      const matchesSpecialty = specialties.size === 0 || specialties.has((r.cpg_specialtydotcare || '').trim().toLowerCase());
      const matchesDoctor = doctors.size === 0 || (!!r.cpg_doctornamedotcare && doctors.has(r.cpg_doctornamedotcare.trim().toLowerCase()));
      const matchesAccount = accounts.size === 0 || accounts.has((r.cpg_accounts || '').trim().toLowerCase());
      const matchesDiagnosis = diagnoses.size === 0 || Array.from(diagnoses).some((code) => r.cpg_diagnosis2?.includes(code));
      const matchesBusinessUnit = businessUnits.size === 0 || businessUnits.has(r._cpg_businessunit_value || '');
      const matchesExamDate = !(examDateFrom || examDateTo) || (!!r.cpg_date && dateInRange(clockDateKey(r.cpg_date), examDateFrom, examDateTo));
      const matchesAuditDate = !(auditDateFrom || auditDateTo) || (!!r.cpg_auditdate && dateInRange(localDateKey(r.cpg_auditdate), auditDateFrom, auditDateTo));
      const ok =
        matchesSearch &&
        matchesAudit &&
        matchesPayment &&
        matchesAiAccuracy &&
        matchesAiReviewed &&
        matchesEmptyFile &&
        matchesOwner &&
        matchesAuditor &&
        matchesSpecialty &&
        matchesDoctor &&
        matchesAccount &&
        matchesDiagnosis &&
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
  }, [sourceRows, search, auditStatusFilter, paymentTypeFilter, aiAccuracyFilter, aiReviewedFilter, emptyFileFilter, owners, auditors, specialties, doctors, accounts, diagnoses, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo]);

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
    setAiAccuracyFilter('');
    setAiReviewedFilter('');
    setEmptyFileFilter('');
    setOwners(new Set());
    setAuditors(new Set());
    setExamDateFrom('');
    setExamDateTo('');
    setAuditDateFrom('');
    setAuditDateTo('');
    setSpecialties(new Set());
    setDoctors(new Set());
    setAccounts(new Set());
    setDiagnoses(new Set());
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

  const selectedRecord = selectedId ? sourceRows.find((r) => r.cpg_egy_medicationauditnoteid === selectedId) || null : null;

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
        if (checked) next.add(r.cpg_egy_medicationauditnoteid);
        else next.delete(r.cpg_egy_medicationauditnoteid);
      });
      return next;
    });
  }

  async function handleAssign(user: { id: string; label: string }) {
    const ids = Array.from(selectedIds);
    const results = await Promise.all(
      ids.map((id) =>
        Cpg_egy_medicationauditnotesService.update(
          id,
          { 'ownerid@odata.bind': `/systemusers(${user.id})` } as unknown as Partial<Omit<Cpg_egy_medicationauditnotesBase, 'cpg_egy_medicationauditnoteid'>>,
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
      const count = await exportOpdToExcel(sorted);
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
          <div className="oa-f-col">
            <label className="oa-f-lbl">Search</label>
            <div className="oa-srch-box" title="Search by patient name, Visit ID, mobile, doctor, specialty, diagnosis or account">
              <span className="oa-srch-ico" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              </span>
              <input className="oa-inp" type="search" aria-label="Search records" placeholder="Name, Visit ID, mobile…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              {search && (
                <button type="button" className="oa-srch-clr" aria-label="Clear search" title="Clear search" onClick={() => { setSearch(''); setPage(1); }}>✕</button>
              )}
            </div>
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
            <label className="oa-f-lbl">AI Accuracy</label>
            <select className="oa-sel" value={aiAccuracyFilter} onChange={(e) => { setAiAccuracyFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              {enumToOptions(Cpg_egy_medicationauditnotescpg_aiaccuracy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">AI Reviewed</label>
            <select className="oa-sel" value={aiReviewedFilter} onChange={(e) => { setAiReviewedFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Empty File</label>
            <select className="oa-sel" value={emptyFileFilter} onChange={(e) => { setEmptyFileFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Owner</label>
            <MultiCheckFilter disabled={exporting} options={options.owners} loading={loadingOptions.has('owners')} selected={owners} onChange={(s) => { setOwners(s); setPage(1); }} placeholder="All Owners" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Auditor Name</label>
            <MultiCheckFilter disabled={exporting} options={options.auditors} loading={loadingOptions.has('auditors')} selected={auditors} onChange={(s) => { setAuditors(s); setPage(1); }} placeholder="All Auditors" />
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
          <div className="oa-f-col">
            <label className="oa-f-lbl">Specialty</label>
            <MultiCheckFilter disabled={exporting} options={options.specialties} loading={loadingOptions.has('specialties')} selected={specialties} onChange={(s) => { setSpecialties(s); setPage(1); }} placeholder="All Specialties" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Doctor Name</label>
            <MultiCheckFilter disabled={exporting} options={options.doctors} loading={loadingOptions.has('doctors')} selected={doctors} onChange={(s) => { setDoctors(s); setPage(1); }} placeholder="All Doctors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Account</label>
            <MultiCheckFilter disabled={exporting} options={options.accounts} loading={loadingOptions.has('accounts')} selected={accounts} onChange={(s) => { setAccounts(s); setPage(1); }} placeholder="All Accounts" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Diagnosis</label>
            <MultiCheckFilter disabled={exporting} options={options.diagnoses} loading={loadingOptions.has('diagnoses')} selected={diagnoses} onChange={(s) => { setDiagnoses(s); setPage(1); }} placeholder="All Diagnoses" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Business Unit</label>
            <MultiCheckFilter disabled={exporting} options={options.businessUnits} loading={loadingOptions.has('businessUnits')} selected={businessUnits} onChange={(s) => { setBusinessUnits(s); setPage(1); }} placeholder="All Units" />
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
                      checked={pageRows.length > 0 && pageRows.every((r) => selectedIds.has(r.cpg_egy_medicationauditnoteid))}
                      onChange={(e) => toggleAllOnPage(e.target.checked)}
                    />
                  </th>
                  <th className="sortable" onClick={() => toggleSort('cpg_patientname')}>Patient ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_filenumberpatientid')}>File No. ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_doctornamedotcare')}>Doctor ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_specialtydotcare')}>Specialty ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_date')}>Examination Date ↕</th>
                  <th>Account</th>
                  <th>Diagnosis</th>
                  <th>Age / Gender</th>
                  <th>Mobile</th>
                  <th className="sortable" onClick={() => toggleSort('auditStatus')}>Audit Status ↕</th>
                  <th style={{ width: 90, textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {dataLoading && (
                  <tr><td colSpan={12}><Loader label="Loading records…" /></td></tr>
                )}
                {!dataLoading && pageRows.length === 0 && (
                  <tr><td colSpan={12} style={{ textAlign: 'center', padding: 40, color: 'var(--dim)' }}>No records found.</td></tr>
                )}
                {!dataLoading &&
                  pageRows.map((r) => {
                    const audited = isAudited(r);
                    const isSelected = selectedIds.has(r.cpg_egy_medicationauditnoteid);
                    return (
                      <tr key={r.cpg_egy_medicationauditnoteid} className={isSelected ? 'selected' : undefined}>
                        <td className="oa-chk-cell">
                          <input
                            type="checkbox"
                            className="oa-chk-inp"
                            checked={isSelected}
                            onChange={(e) => toggleRowSelected(r.cpg_egy_medicationauditnoteid, e.target.checked)}
                          />
                        </td>
                        <td style={{ fontWeight: 600 }}>{r.cpg_patientname || '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)', color: 'var(--gold-dark)' }}>{r.cpg_filenumberpatientid || '–'}</td>
                        <td>{r.cpg_doctornamedotcare || '–'}</td>
                        <td><span className="oa-badge blue">{r.cpg_specialtydotcare || '–'}</span></td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatClockDate(r.cpg_date)}</td>
                        <td><div className="oa-diag" title={r.cpg_accounts || ''}>{r.cpg_accounts || '–'}</div></td>
                        <td><div className="oa-diag" title={r.cpg_diagnosis2 || ''}>{r.cpg_diagnosis2 || '–'}</div></td>
                        <td>
                          <div style={{ fontSize: 12 }}>{r.cpg_agerange != null ? `${r.cpg_agerange} yrs` : '–'}</div>
                          <div style={{ fontSize: 10, color: 'var(--muted)' }}>{r.cpg_gendernamename || '–'}</div>
                        </td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>{r.cpg_mobilenumber || '–'}</td>
                        <td>
                          {audited ? <span className="oa-badge green">✓ Audited</span> : <span className="oa-badge gray">⏳ Pending</span>}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button className={`oa-obtn${audited ? ' edit' : ''}`} onClick={() => setSelectedId(r.cpg_egy_medicationauditnoteid)}>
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
        <EgyOpdAuditModal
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
