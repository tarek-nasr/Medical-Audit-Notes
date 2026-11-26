import { useEffect, useMemo, useRef, useState } from 'react';
import { Cpg_ksa_ermedicalauditnotesService } from '../../dataverse/services';
import type { Cpg_ksa_ermedicalauditnotes, Cpg_ksa_ermedicalauditnotesBase } from '../../generated/models/Cpg_ksa_ermedicalauditnotesModel';
import { Cpg_ksa_ermedicalauditnotescpg_aiaccuracy } from '../../generated/models/Cpg_ksa_ermedicalauditnotesModel';
import { enumToOptions } from '../opd/enumOptions';
import { SystemusersService } from '../../dataverse/services';
import { BusinessunitsService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { fetchAllPages } from '../../utils/dataverse';
import { fetchDistinctValues } from '../../dataverse/crossEnv';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { TopScrollBar } from '../common/TopScrollBar';
import { Pager } from '../tables/Pager';
import { KsaErAuditModal } from './KsaErAuditModal';
import { AssignUserModal } from '../opd/AssignUserModal';
import { exportKsaErToExcel } from './exportKsaErExcel';
import { Loader } from '../common/Loader';
import { useToast } from '../Toast';
import { formatClockDate } from '../../utils/format';
import '../../styles/opd-audit.css';
import { clockDateKey, clockDayRangeFilter, localDateKey, localDayRangeFilter } from '../../utils/dates';

// The ER note has no equivalent of OPD's cpg_diagnosis2 — its diagnosis field is cpg_diagnosis
// directly, so the base view filter matches on that column instead.
const BASE_FILTER = "cpg_diagnosis ne null and cpg_diagnosis ne '' and statecode eq 0";

const SELECT_FIELDS = [
  'cpg_ksa_ermedicalauditnoteid',
  'cpg_patientname',
  'cpg_visit_id',
  'cpg_filenumberpatientid',
  'cpg_mobilenumber',
  'cpg_age',
  'cpg_gender',
  'cpg_date',
  'cpg_doctornamedotcare',
  'cpg_specialtydotcare',
  'cpg_accounts',
  'cpg_subaccounts',
  'cpg_paymenttype',
  'cpg_filereviewed',
  'cpg_auditdate',
  'cpg_auditteam',
  'cpg_medicationappropriate',
  'cpg_investigationappropriate',
  'cpg_procedureappropriate',
  'cpg_consultationappropriate',
  'cpg_episodekey',
  'cpg_diagnosis',
  'cpg_doctoremail',
  'cpg_specialtycode',
  'cpg_clvcount',
  'cpg_clvvalue',
  'cpg_cmpcount',
  '_cpg_auditorname_value',
  '_cpg_bu_value',
  '_cpg_doctorname_value',
  '_cpg_specialties_value',
  '_ownerid_value',
  '_cpg_riskfactor1_value',
  '_cpg_riskfactor2_value',
  '_cpg_recommendationforttpfup_value',
  '_createdby_value',
  'createdon',
  'cpg_finaldiagnosis',
  'cpg_nddiagnosis',
  'cpg_diseasestatus',
  'cpg_ttpstatus',
  'cpg_followuprequests',
  'cpg_comorbidities',
  'cpg_dispositiondischargestatus',
  'cpg_historyadequacy',
  'cpg_chiefcomplaintadequacy',
  'cpg_examinationadequacy',
  'cpg_diagnosisadequacy',
  'cpg_allergyadequacy',
  'cpg_planofcareadequacy',
  'cpg_dispositiondischargeadequacy',
  'cpg_labfinding',
  'cpg_radfinding',
  'cpg_chiefcomplain',
  'cpg_riskfactor3',
  'cpg_chiefcomplain2',
  'cpg_treatmentplanplanofcare',
  'cpg_allergy',
  'cpg_clinicalexamination',
  'cpg_history',
  'cpg_icd10diagnosisaccuracy',
  'cpg_diagnosisvalue',
  'cpg_recommendationforleakage',
  'cpg_leakagedatetocall',
  'cpg_servicesrequested',
  'cpg_servicesrequired',
  'cpg_documentationquality',
  'cpg_documentationcompleteness',
  'cpg_cpgcompliance',
  'cpg_servicesdone',
  'cpg_recommendationforcomprehensiveness',
  'cpg_comprehensivenessdatetocall',
  'cpg_recommendationforclinicalvariance',
  'cpg_clinicalvariancedatetocall',
  'cpg_opportunity',
  'cpg_serviceunjustified',
  'cpg_calltoaction',
  'cpg_auditnotes',
  'cpg_clinicalnotes',
  'cpg_historyai',
  'cpg_chiefcomplaintai',
  'cpg_clinicalexaminationai',
  'cpg_diagnosisai',
  'cpg_allergyai',
  'cpg_treatmentplanai',
  'cpg_dispositiondischargeai',
  'cpg_icd10accuracyai',
  'cpg_finaldiagnosisai',
  'cpg_aiaccuracy',
  'cpg_aireviewed',
  'cpg_emptyfile',
  'cpg_aidefect',
  'cpg_ttpfupdatetocall',
  'cpg_indicationforer',
  'cpg_consultationrequest',
  'cpg_eroutcome',
  'cpg_damareason',
];

// Independent of the current row set — used only to build the filter-dropdown option lists
// from every matching record in the table, not just whichever ones happen to be loaded.
const OPTION_SELECT_FIELDS = [
  'cpg_ksa_ermedicalauditnoteid',
  'cpg_paymenttype',
  'cpg_specialtydotcare',
  'cpg_accounts',
  'cpg_doctornamedotcare',
  'cpg_diagnosis',
  '_ownerid_value',
  '_cpg_auditorname_value',
  '_cpg_bu_value',
];

const TOP_ROWS = 5000;
const FILTER_DEBOUNCE_MS = 300;

type WithOwnerLookup = { _ownerid_value?: string };

function odEsc(v: string): string {
  return v.replace(/'/g, "''");
}

// Descriptions can contain commas themselves ("Hypertension (essential, primary)"), so only a
// comma followed by the next ICD code ("I10 -", "E11.71 -") starts a new entry.
const DIAGNOSIS_SEPARATOR = /\s*,\s*(?=[A-Z]\d[0-9A-Z](?:\.[0-9A-Z]{1,4})?\s*-)/;

// cpg_diagnosis holds a list of "CODE - Description" entries separated by ", " (or "," in older
// rows); each one becomes its own option.
function addDiagnoses(map: Map<string, string>, raw: string) {
  const seen = new Set<string>();
  raw.split(DIAGNOSIS_SEPARATOR).forEach((seg) => {
    const code = seg.trim();
    if (!code) return;
    const key = code.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    if (!map.has(code)) map.set(code, code);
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

function sortedValues(values: Set<string>): Option[] {
  return Array.from(values).sort().map((v) => ({ value: v, label: v }));
}

function sortedByLabel(map: Map<string, string>): Option[] {
  return Array.from(map.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

function sortedByValue(map: Map<string, string>): Option[] {
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([value, label]) => ({ value, label }));
}

// Filter-dropdown options survive leaving and returning to the page; Refresh Data reloads them.
let cachedOptions: FilterOptions | null = null;

const ENTITY_SET = 'cpg_ksa_ermedicalauditnotes';
const ENTITY_LOGICAL_NAME = 'cpg_ksa_ermedicalauditnote';
// FetchXML twin of BASE_FILTER. Dataverse stores empty strings as null, so not-null also covers
// the OData `ne ''` clause.
const BASE_FETCH_CONDITIONS =
  '<condition attribute="cpg_diagnosis" operator="not-null"/><condition attribute="statecode" operator="eq" value="0"/>';
const FORMATTED = '@OData.Community.Display.V1.FormattedValue';

function distinctRows(attribute: string) {
  return fetchDistinctValues(ENTITY_SET, ENTITY_LOGICAL_NAME, attribute, BASE_FETCH_CONDITIONS);
}

function distinctText(attribute: string, trim = false) {
  return async () => {
    const values = new Set<string>();
    (await distinctRows(attribute)).forEach((r) => {
      const v = r[attribute];
      if (typeof v === 'string' && v) values.add(trim ? v.trim() : v);
    });
    return sortedValues(values);
  };
}

// Lookups come back as `_<attr>_value` plus the display name in its FormattedValue annotation, so
// no separate users/business-units download is needed.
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

async function distinctDiagnoses() {
  const map = new Map<string, string>();
  (await distinctRows('cpg_diagnosis')).forEach((r) => {
    if (typeof r.cpg_diagnosis === 'string' && r.cpg_diagnosis) addDiagnoses(map, r.cpg_diagnosis);
  });
  return sortedByValue(map);
}

const DISTINCT_LOADERS: Record<keyof FilterOptions, () => Promise<Option[]>> = {
  paymentTypes: distinctText('cpg_paymenttype'),
  specialties: distinctText('cpg_specialtydotcare'),
  accounts: distinctText('cpg_accounts'),
  doctors: distinctText('cpg_doctornamedotcare', true),
  diagnoses: distinctDiagnoses,
  owners: distinctLookup('ownerid'),
  auditors: distinctLookup('cpg_auditorname'),
  businessUnits: distinctLookup('cpg_bu'),
};

// Fallback when the distinct queries fail: download every matching record (narrow select) and
// build the options client-side. Slow on a large table, but always works.
async function loadOptionsFullScan(): Promise<FilterOptions> {
  const [optionRows, usersResult, businessUnitsResult] = await Promise.all([
    fetchAllPages<Cpg_ksa_ermedicalauditnotes>((skipToken) =>
      Cpg_ksa_ermedicalauditnotesService.getAll({ select: OPTION_SELECT_FIELDS, filter: BASE_FILTER, maxPageSize: 5000, skipToken }),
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

  const paymentTypeSet = new Set<string>();
  const specialtySet = new Set<string>();
  const accountSet = new Set<string>();
  const doctorSet = new Set<string>();
  const ownerMap = new Map<string, string>();
  const auditorMap = new Map<string, string>();
  const businessUnitMap = new Map<string, string>();
  const diagnosisMap = new Map<string, string>();

  optionRows.forEach((r) => {
    if (r.cpg_paymenttype) paymentTypeSet.add(r.cpg_paymenttype);
    if (r.cpg_specialtydotcare) specialtySet.add(r.cpg_specialtydotcare);
    if (r.cpg_accounts) accountSet.add(r.cpg_accounts);
    if (r.cpg_doctornamedotcare) doctorSet.add(r.cpg_doctornamedotcare.trim());
    const ownerId = (r as WithOwnerLookup)._ownerid_value;
    if (ownerId) ownerMap.set(ownerId, userNameById.get(ownerId) || ownerId);
    if (r._cpg_auditorname_value) auditorMap.set(r._cpg_auditorname_value, userNameById.get(r._cpg_auditorname_value) || r._cpg_auditorname_value);
    if (r._cpg_bu_value) businessUnitMap.set(r._cpg_bu_value, businessUnitNameById.get(r._cpg_bu_value) || r._cpg_bu_value);
    if (r.cpg_diagnosis) addDiagnoses(diagnosisMap, r.cpg_diagnosis);
  });

  return {
    paymentTypes: sortedValues(paymentTypeSet),
    owners: sortedByLabel(ownerMap),
    auditors: sortedByLabel(auditorMap),
    specialties: sortedValues(specialtySet),
    doctors: sortedValues(doctorSet),
    accounts: sortedValues(accountSet),
    diagnoses: sortedByValue(diagnosisMap),
    businessUnits: sortedByLabel(businessUnitMap),
  };
}

// Mirrors dateInRange's semantics for the server-side OData filter: only From set → exact date
// only; only To set → exact date only; both set → inclusive range.
function buildDateRangeFilter(field: string, fromV: string, toV: string, clockTime = false): string {
  if (!fromV && !toV) return '';
  const lower = fromV && toV ? fromV : fromV || toV;
  const upper = fromV && toV ? toV : fromV || toV;
  return clockTime ? clockDayRangeFilter(field, lower, upper) : localDayRangeFilter(field, lower, upper);
}

interface FilterState {
  search: string;
  auditStatusFilter: string;
  auditTeamFilter: string;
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

// Builds the extra (non-base) OData $filter clause from the current filter selections. Unlike
// EgyOpdList, the ER table's free-text choice fields (Payment Type/Specialty/Doctor/Account)
// are matched with plain eq — not tolower() — matching the legacy ER web resource's filter,
// which never case-folded these values.
function buildODataFilter(f: FilterState): string {
  const parts: string[] = [];
  const q = f.search.trim();
  if (q) {
    const qq = odEsc(q);
    parts.push(
      `(contains(cpg_patientname,'${qq}') or contains(cpg_visit_id,'${qq}') or contains(cpg_mobilenumber,'${qq}') or contains(cpg_doctornamedotcare,'${qq}') or contains(cpg_specialtydotcare,'${qq}') or contains(cpg_diagnosis,'${qq}') or contains(cpg_accounts,'${qq}'))`,
    );
  }
  if (f.auditStatusFilter === 'yes') parts.push("(cpg_auditdate ne null or contains(cpg_filereviewed,'Yes'))");
  else if (f.auditStatusFilter === 'no') parts.push("(cpg_auditdate eq null and not contains(cpg_filereviewed,'Yes'))");
  if (f.auditTeamFilter) parts.push(`cpg_auditteam eq ${parseInt(f.auditTeamFilter, 10)}`);
  if (f.paymentTypeFilter) parts.push(`cpg_paymenttype eq '${odEsc(f.paymentTypeFilter)}'`);
  if (f.aiAccuracyFilter) parts.push(`cpg_aiaccuracy eq ${parseInt(f.aiAccuracyFilter, 10)}`);
  if (f.aiReviewedFilter === 'yes') parts.push('cpg_aireviewed eq true');
  else if (f.aiReviewedFilter === 'no') parts.push('(cpg_aireviewed eq false or cpg_aireviewed eq null)');
  if (f.emptyFileFilter === 'yes') parts.push('cpg_emptyfile eq true');
  else if (f.emptyFileFilter === 'no') parts.push('(cpg_emptyfile eq false or cpg_emptyfile eq null)');
  if (f.owners.size) parts.push(`(${Array.from(f.owners).map((x) => `_ownerid_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.auditors.size) parts.push(`(${Array.from(f.auditors).map((x) => `_cpg_auditorname_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.specialties.size) parts.push(`(${Array.from(f.specialties).map((x) => `cpg_specialtydotcare eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.doctors.size) parts.push(`(${Array.from(f.doctors).map((x) => `contains(cpg_doctornamedotcare,'${odEsc(x)}')`).join(' or ')})`);
  if (f.accounts.size) parts.push(`(${Array.from(f.accounts).map((x) => `cpg_accounts eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.diagnoses.size) parts.push(`(${Array.from(f.diagnoses).map((x) => `contains(cpg_diagnosis,'${odEsc(x)}')`).join(' or ')})`);
  if (f.businessUnits.size) parts.push(`(${Array.from(f.businessUnits).map((x) => `_cpg_bu_value eq '${odEsc(x)}'`).join(' or ')})`);
  const examRange = buildDateRangeFilter('cpg_date', f.examDateFrom, f.examDateTo, true);
  if (examRange) parts.push(examRange);
  const auditRange = buildDateRangeFilter('cpg_auditdate', f.auditDateFrom, f.auditDateTo);
  if (auditRange) parts.push(auditRange);
  return parts.join(' and ');
}

type SortKey = 'cpg_patientname' | 'cpg_filenumberpatientid' | 'cpg_doctornamedotcare' | 'cpg_specialtydotcare' | 'cpg_date' | 'auditStatus';

function isAudited(r: Cpg_ksa_ermedicalauditnotes): boolean {
  return !!(r.cpg_auditdate || (r.cpg_filereviewed && r.cpg_filereviewed.includes('Yes')));
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

const SORT_ACCESSORS: Record<SortKey, (r: Cpg_ksa_ermedicalauditnotes) => string> = {
  cpg_patientname: (r) => r.cpg_patientname || '',
  cpg_filenumberpatientid: (r) => r.cpg_filenumberpatientid || '',
  cpg_doctornamedotcare: (r) => r.cpg_doctornamedotcare || '',
  cpg_specialtydotcare: (r) => r.cpg_specialtydotcare || '',
  cpg_date: (r) => r.cpg_date || '',
  auditStatus: (r) => (isAudited(r) ? '1' : '0'),
};

export function KsaErList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_ksa_ermedicalauditnotesService.getAll({ select: SELECT_FIELDS, filter: BASE_FILTER, orderBy: ['cpg_date desc'], top: TOP_ROWS, skipToken }),
  );

  const [search, setSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [auditTeamFilter, setAuditTeamFilter] = useState('');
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
  const [refreshTick, setRefreshTick] = useState(0);
  const [exporting, setExporting] = useState(false);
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

  const [serverFilteredRows, setServerFilteredRows] = useState<Cpg_ksa_ermedicalauditnotes[] | null>(null);
  const [filtering, setFiltering] = useState(false);

  const oDataExtraFilter = useMemo(
    () =>
      buildODataFilter({
        search,
        auditStatusFilter,
        auditTeamFilter,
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
    [search, auditStatusFilter, auditTeamFilter, paymentTypeFilter, aiAccuracyFilter, aiReviewedFilter, emptyFileFilter, owners, auditors, specialties, doctors, accounts, diagnoses, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo],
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
        const result = await fetchAllPages<Cpg_ksa_ermedicalauditnotes>((skipToken) =>
          Cpg_ksa_ermedicalauditnotesService.getAll({ select: SELECT_FIELDS, filter: combinedFilter, orderBy: ['cpg_date desc'], maxPageSize: 5000, skipToken }),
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
        !q ||
        [r.cpg_patientname, r.cpg_visit_id, r.cpg_mobilenumber, r.cpg_doctornamedotcare, r.cpg_specialtydotcare, r.cpg_diagnosis, r.cpg_accounts]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const audit = isAudited(r);
      const matchesAudit = !auditStatusFilter || (auditStatusFilter === 'yes' ? audit : !audit);
      const matchesPayment = !paymentTypeFilter || r.cpg_paymenttype === paymentTypeFilter;
      const matchesTeam = !auditTeamFilter || String(r.cpg_auditteam) === auditTeamFilter;
      const matchesAiAccuracy = !aiAccuracyFilter || String(r.cpg_aiaccuracy ?? '') === aiAccuracyFilter;
      const aiReviewed = r.cpg_aireviewed === true;
      const matchesAiReviewed = !aiReviewedFilter || (aiReviewedFilter === 'yes' ? aiReviewed : !aiReviewed);
      const matchesEmptyFile = !emptyFileFilter || (emptyFileFilter === 'yes' ? r.cpg_emptyfile === true : r.cpg_emptyfile !== true);
      const matchesOwner = owners.size === 0 || owners.has((r as WithOwnerLookup)._ownerid_value || '');
      const matchesAuditor = auditors.size === 0 || auditors.has(r._cpg_auditorname_value || '');
      const matchesSpecialty = specialties.size === 0 || specialties.has(r.cpg_specialtydotcare || '');
      const matchesDoctor = doctors.size === 0 || (!!r.cpg_doctornamedotcare && doctors.has(r.cpg_doctornamedotcare.trim()));
      const matchesAccount = accounts.size === 0 || accounts.has(r.cpg_accounts || '');
      const matchesDiagnosis = diagnoses.size === 0 || Array.from(diagnoses).some((code) => r.cpg_diagnosis?.includes(code));
      const matchesBusinessUnit = businessUnits.size === 0 || businessUnits.has(r._cpg_bu_value || '');
      const matchesExamDate = !(examDateFrom || examDateTo) || (!!r.cpg_date && dateInRange(clockDateKey(r.cpg_date), examDateFrom, examDateTo));
      const matchesAuditDate = !(auditDateFrom || auditDateTo) || (!!r.cpg_auditdate && dateInRange(localDateKey(r.cpg_auditdate), auditDateFrom, auditDateTo));
      const ok =
        matchesSearch &&
        matchesAudit &&
        matchesPayment &&
        matchesTeam &&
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
  }, [sourceRows, search, auditStatusFilter, auditTeamFilter, paymentTypeFilter, aiAccuracyFilter, aiReviewedFilter, emptyFileFilter, owners, auditors, specialties, doctors, accounts, diagnoses, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo]);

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
    setAuditTeamFilter('');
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

  const selectedRecord = selectedId ? sourceRows.find((r) => r.cpg_ksa_ermedicalauditnoteid === selectedId) || null : null;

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
        if (checked) next.add(r.cpg_ksa_ermedicalauditnoteid);
        else next.delete(r.cpg_ksa_ermedicalauditnoteid);
      });
      return next;
    });
  }

  async function handleAssign(user: { id: string; label: string }) {
    const ids = Array.from(selectedIds);
    const results = await Promise.all(
      ids.map((id) =>
        Cpg_ksa_ermedicalauditnotesService.update(
          id,
          { 'ownerid@odata.bind': `/systemusers(${user.id})` } as unknown as Partial<Omit<Cpg_ksa_ermedicalauditnotesBase, 'cpg_ksa_ermedicalauditnoteid'>>,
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
      const count = await exportKsaErToExcel(sorted);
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
            <label className="oa-f-lbl">Audit Team</label>
            <select className="oa-sel" value={auditTeamFilter} onChange={(e) => { setAuditTeamFilter(e.target.value); setPage(1); }}>
              <option value="">All Teams</option>
              <option value="769380000">Risk Management</option>
              <option value="769380001">Medical Audit</option>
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
            <label className="oa-f-lbl">Owner</label>
            <MultiCheckFilter disabled={exporting} options={options.owners} selected={owners} onChange={(s) => { setOwners(s); setPage(1); }} placeholder="All Owners" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Auditor Name</label>
            <MultiCheckFilter disabled={exporting} options={options.auditors} selected={auditors} onChange={(s) => { setAuditors(s); setPage(1); }} placeholder="All Auditors" />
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
            <MultiCheckFilter disabled={exporting} options={options.specialties} selected={specialties} onChange={(s) => { setSpecialties(s); setPage(1); }} placeholder="All Specialties" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Doctor Name</label>
            <MultiCheckFilter disabled={exporting} options={options.doctors} selected={doctors} onChange={(s) => { setDoctors(s); setPage(1); }} placeholder="All Doctors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Account</label>
            <MultiCheckFilter disabled={exporting} options={options.accounts} selected={accounts} onChange={(s) => { setAccounts(s); setPage(1); }} placeholder="All Accounts" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Diagnosis</label>
            <MultiCheckFilter disabled={exporting} options={options.diagnoses} selected={diagnoses} onChange={(s) => { setDiagnoses(s); setPage(1); }} placeholder="All Diagnoses" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Business Unit</label>
            <MultiCheckFilter disabled={exporting} options={options.businessUnits} selected={businessUnits} onChange={(s) => { setBusinessUnits(s); setPage(1); }} placeholder="All Units" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">AI Accuracy</label>
            <select className="oa-sel" value={aiAccuracyFilter} onChange={(e) => { setAiAccuracyFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_aiaccuracy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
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
              title={dataLoading ? 'Waiting for data to finish refreshing…' : 'Export all currently filtered records, their Lost Opportunities and Overuses to a single Excel sheet'}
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
                      checked={pageRows.length > 0 && pageRows.every((r) => selectedIds.has(r.cpg_ksa_ermedicalauditnoteid))}
                      onChange={(e) => toggleAllOnPage(e.target.checked)}
                    />
                  </th>
                  <th className="sortable" onClick={() => toggleSort('cpg_patientname')}>Patient ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_filenumberpatientid')}>File No. ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_doctornamedotcare')}>Doctor ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_specialtydotcare')}>Specialty ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_date')}>Examination Date ↕</th>
                  <th>Documentation Completeness</th>
                  <th>Diagnosis</th>
                  <th>Documentation Quality</th>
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
                    const isSelected = selectedIds.has(r.cpg_ksa_ermedicalauditnoteid);
                    return (
                      <tr key={r.cpg_ksa_ermedicalauditnoteid} className={isSelected ? 'selected' : undefined}>
                        <td className="oa-chk-cell">
                          <input
                            type="checkbox"
                            className="oa-chk-inp"
                            checked={isSelected}
                            onChange={(e) => toggleRowSelected(r.cpg_ksa_ermedicalauditnoteid, e.target.checked)}
                          />
                        </td>
                        <td style={{ fontWeight: 600 }}>{r.cpg_patientname || '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)', color: 'var(--gold-dark)' }}>{r.cpg_filenumberpatientid || '–'}</td>
                        <td>{r.cpg_doctornamedotcare || '–'}</td>
                        <td><span className="oa-badge blue">{r.cpg_specialtydotcare || '–'}</span></td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatClockDate(r.cpg_date)}</td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{r.cpg_documentationcompleteness ?? '–'}</td>
                        <td><div className="oa-diag" title={r.cpg_diagnosis || ''}>{r.cpg_diagnosis || '–'}</div></td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{r.cpg_documentationquality ?? '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>{r.cpg_mobilenumber || '–'}</td>
                        <td>
                          {audited ? <span className="oa-badge green">✓ Audited</span> : <span className="oa-badge gray">⏳ Pending</span>}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button className={`oa-obtn${audited ? ' edit' : ''}`} onClick={() => setSelectedId(r.cpg_ksa_ermedicalauditnoteid)}>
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
        <KsaErAuditModal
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
