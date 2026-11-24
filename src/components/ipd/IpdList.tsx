import { useEffect, useMemo, useRef, useState } from 'react';
import { Ipd_visitsService } from '../../dataverse/services';
import type { Ipd_visits } from '../../generated/models/Ipd_visitsModel';
import { Ipd_visitscpg_admissionstatus } from '../../generated/models/Ipd_visitsModel';
import { Cpg_egy_ipdmedicalauditsService } from '../../dataverse/services';
import type { Cpg_egy_ipdmedicalaudits } from '../../generated/models/Cpg_egy_ipdmedicalauditsModel';
import { SystemusersService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { fetchAllPages } from '../../utils/dataverse';
import { fetchDistinctValues } from '../../dataverse/crossEnv';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { TopScrollBar } from '../common/TopScrollBar';
import { Pager } from '../tables/Pager';
import { IpdAuditModal } from './IpdAuditModal';
import { AssignUserModal } from '../opd/AssignUserModal';
import { exportIpdToExcel } from './exportIpdExcel';
import { Loader } from '../common/Loader';
import { useToast } from '../Toast';
import { formatClockDate } from '../../utils/format';
import '../../styles/opd-audit.css';
import { clockDateKey, clockDayRangeFilter, localDateKey, localDayRangeFilter } from '../../utils/dates';

// Unlike OPD/ER, IPD has no diagnosis-based gate on its base list — every visit is shown,
// audited or not, matching the legacy web resource (which loads /ipd_visits with no $filter
// at all). The audit record (cpg_egy_ipdmedicalaudits) is a separate, optional 1:1 child of
// the visit, created on first save rather than pre-existing for every row.
const VISIT_SELECT_FIELDS = [
  'ipd_name',
  'ipd_visitid',
  'sickleav_patientname',
  'ipd_patientcode',
  'ipd_mainspecialty',
  'ipd_diagnosis',
  'ipd_accommodationstartdate',
  'ipd_medicaldischargedate',
  'ipd_doctorname',
  'ipd_buildingname',
  'ipd_floor',
  'ipd_actualclass',
  'ipd_bedname',
  'ipd_effectiveclass',
  'ipd_bu',
  'ipd_examinationdate',
  'cpg_admissionstatus',
  'cpg_patientage',
  'cpg_phonenumber',
  'ipd_financialstatus',
  'ipd_contractorcompany',
  '_ownerid_value',
  'ipd_episodekey',
  'ipd_accommodationenddate',
];

const AUDIT_SELECT_FIELDS = [
  'cpg_egy_ipdmedicalauditid',
  'cpg_name',
  '_cpg_ipdvisit_value',
  'cpg_auditteam',
  'cpg_auditdate',
  'modifiedon',
  '_cpg_auditorname_value',
  'cpg_filereviewed',
  'cpg_provisionaldiagnosis',
  'cpg_finaldiagnosis',
  'cpg_patientclinicaloutcome',
  'cpg_icdchosen',
  'cpg_icd10accuracy',
  'cpg_cpgcompliancestatus',
  'cpg_dayreadmission',
  'cpg_history',
  'cpg_clinicalassessment',
  'cpg_handover',
  'cpg_discharge',
  'cpg_managementplanpresence',
  'cpg_managementplanquality',
  'cpg_managementplancomment',
  'cpg_isavteassessmentavailableforthepatient',
  'cpg_isthecoagulationstatuscorrect',
  'cpg_isthevtescoreaccurate',
  'cpg_morbiditytrigger',
  'cpg_morbiditydiscussed',
  'cpg_morbidityfinalized',
  'cpg_morbiditytriggertypes',
  'cpg_comprehensiveopportunity',
  'cpg_comprehensivecalltoaction',
  'cpg_operativecase',
  'cpg_preanesthesiadocumentation',
  'cpg_operativenotesmatchoperationcode',
  'cpg_auditorcommentsonornotes',
  'cpg_indicationforsurgerydocumentation',
  'cpg_operativenotes',
  'cpg_postoperativeinstructionsdocumentedandclear',
  'cpg_auditnotes',
];

const TOP_ROWS = 5000;
const FILTER_DEBOUNCE_MS = 300;

type WithOwnerLookup = { _ownerid_value?: string };

function odEsc(v: string): string {
  return v.replace(/'/g, "''");
}

function buildDateRangeFilter(field: string, fromV: string, toV: string, clockTime = false): string {
  if (!fromV && !toV) return '';
  const lower = fromV && toV ? fromV : fromV || toV;
  const upper = fromV && toV ? toV : fromV || toV;
  return clockTime ? clockDayRangeFilter(field, lower, upper) : localDayRangeFilter(field, lower, upper);
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

type Option = { value: string; label: string };

interface FilterOptions {
  owners: Option[];
  auditors: Option[];
  specialties: Option[];
  floors: Option[];
  actualClasses: Option[];
  effectiveClasses: Option[];
  businessUnits: Option[];
  contractorCompanies: Option[];
}

const EMPTY_OPTIONS: FilterOptions = {
  owners: [],
  auditors: [],
  specialties: [],
  floors: [],
  actualClasses: [],
  effectiveClasses: [],
  businessUnits: [],
  contractorCompanies: [],
};

function sortedValues(values: Set<string>): Option[] {
  return Array.from(values).sort().map((v) => ({ value: v, label: v }));
}

function sortedByLabel(map: Map<string, string>): Option[] {
  return Array.from(map.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

// Filter-dropdown options survive leaving and returning to the page; Refresh Data reloads them.
let cachedOptions: FilterOptions | null = null;

const VISIT_SET = 'ipd_visits';
const VISIT_LOGICAL_NAME = 'ipd_visit';
const AUDIT_SET = 'cpg_egy_ipdmedicalaudits';
const AUDIT_LOGICAL_NAME = 'cpg_egy_ipdmedicalaudit';
// Same rows loadAudits() keeps: active audits that are linked to a visit.
const AUDIT_FETCH_CONDITIONS =
  '<condition attribute="statecode" operator="eq" value="0"/><condition attribute="cpg_ipdvisit" operator="not-null"/>';
const FORMATTED = '@OData.Community.Display.V1.FormattedValue';

function distinctVisitText(attribute: string) {
  return async () => {
    const values = new Set<string>();
    (await fetchDistinctValues(VISIT_SET, VISIT_LOGICAL_NAME, attribute)).forEach((r) => {
      const v = r[attribute];
      if (typeof v === 'string' && v) values.add(v);
    });
    return sortedValues(values);
  };
}

// Lookups come back as `_<attr>_value` plus the display name in its FormattedValue annotation, so
// no separate users download is needed.
function distinctLookup(entitySet: string, logicalName: string, attribute: string, conditions = '') {
  return async () => {
    const key = `_${attribute}_value`;
    const map = new Map<string, string>();
    (await fetchDistinctValues(entitySet, logicalName, attribute, conditions)).forEach((r) => {
      const id = r[key];
      if (typeof id === 'string' && id) map.set(id, (r[`${key}${FORMATTED}`] as string | undefined) || id);
    });
    return sortedByLabel(map);
  };
}

const DISTINCT_LOADERS: Record<keyof FilterOptions, () => Promise<Option[]>> = {
  owners: distinctLookup(VISIT_SET, VISIT_LOGICAL_NAME, 'ownerid'),
  auditors: distinctLookup(AUDIT_SET, AUDIT_LOGICAL_NAME, 'cpg_auditorname', AUDIT_FETCH_CONDITIONS),
  specialties: distinctVisitText('ipd_mainspecialty'),
  floors: distinctVisitText('ipd_floor'),
  actualClasses: distinctVisitText('ipd_actualclass'),
  effectiveClasses: distinctVisitText('ipd_effectiveclass'),
  businessUnits: distinctVisitText('ipd_bu'),
  contractorCompanies: distinctVisitText('ipd_contractorcompany'),
};

// Fallback when the distinct queries fail: download every visit (narrow select) and build the
// visit-level options client-side. Auditors then come from the loaded audit records instead.
async function loadVisitOptionsFullScan(): Promise<Omit<FilterOptions, 'auditors'>> {
  const [visitOwnerRows, userRows] = await Promise.all([
    fetchAllPages<Ipd_visits>((skipToken) =>
      Ipd_visitsService.getAll({ select: ['ipd_visitid', 'ipd_mainspecialty', 'ipd_floor', 'ipd_actualclass', 'ipd_effectiveclass', 'ipd_bu', 'ipd_contractorcompany', '_ownerid_value'], maxPageSize: 5000, skipToken }),
    ),
    fetchAllPages((skipToken) => SystemusersService.getAll({ select: ['systemuserid', 'fullname'], maxPageSize: 5000, skipToken })),
  ]);
  const userNameById = new Map(userRows.filter((u) => u.fullname).map((u) => [u.systemuserid, u.fullname!]));

  const specialtySet = new Set<string>();
  const floorSet = new Set<string>();
  const actualClassSet = new Set<string>();
  const effectiveClassSet = new Set<string>();
  const businessUnitSet = new Set<string>();
  const contractorCompanySet = new Set<string>();
  const ownerMap = new Map<string, string>();
  visitOwnerRows.forEach((r) => {
    if (r.ipd_mainspecialty) specialtySet.add(r.ipd_mainspecialty);
    if (r.ipd_floor) floorSet.add(r.ipd_floor);
    if (r.ipd_actualclass) actualClassSet.add(r.ipd_actualclass);
    if (r.ipd_effectiveclass) effectiveClassSet.add(r.ipd_effectiveclass);
    if (r.ipd_bu) businessUnitSet.add(r.ipd_bu);
    if (r.ipd_contractorcompany) contractorCompanySet.add(r.ipd_contractorcompany);
    const ownerId = (r as WithOwnerLookup)._ownerid_value;
    if (ownerId) ownerMap.set(ownerId, userNameById.get(ownerId) || ownerId);
  });

  return {
    owners: sortedByLabel(ownerMap),
    specialties: sortedValues(specialtySet),
    floors: sortedValues(floorSet),
    actualClasses: sortedValues(actualClassSet),
    effectiveClasses: sortedValues(effectiveClassSet),
    businessUnits: sortedValues(businessUnitSet),
    contractorCompanies: sortedValues(contractorCompanySet),
  };
}

interface VisitFilterState {
  search: string;
  owners: Set<string>;
  admissionStatus: string;
  specialties: Set<string>;
  floors: Set<string>;
  actualClasses: Set<string>;
  effectiveClasses: Set<string>;
  businessUnits: Set<string>;
  contractorCompanies: Set<string>;
  admissionFrom: string;
  admissionTo: string;
  dischargeFrom: string;
  dischargeTo: string;
}

// Only the visit-native fields can be pushed down to an OData $filter — audit-derived fields
// (status/team/auditor/audit date) only exist once the audit map is joined client-side, exactly
// like the legacy web resource's buildVisitODataFilter()/applyFiltersLocal() split.
function buildVisitODataFilter(f: VisitFilterState): string {
  const parts: string[] = [];
  const q = f.search.trim();
  if (q) {
    const qq = odEsc(q);
    parts.push(
      `(contains(ipd_name,'${qq}') or contains(sickleav_patientname,'${qq}') or contains(ipd_patientcode,'${qq}') or contains(ipd_diagnosis,'${qq}') or contains(ipd_mainspecialty,'${qq}') or contains(cpg_phonenumber,'${qq}') or contains(ipd_doctorname,'${qq}'))`,
    );
  }
  if (f.specialties.size) parts.push(`(${Array.from(f.specialties).map((x) => `ipd_mainspecialty eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.floors.size) parts.push(`(${Array.from(f.floors).map((x) => `ipd_floor eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.actualClasses.size) parts.push(`(${Array.from(f.actualClasses).map((x) => `ipd_actualclass eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.effectiveClasses.size) parts.push(`(${Array.from(f.effectiveClasses).map((x) => `ipd_effectiveclass eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.businessUnits.size) parts.push(`(${Array.from(f.businessUnits).map((x) => `ipd_bu eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.contractorCompanies.size) parts.push(`(${Array.from(f.contractorCompanies).map((x) => `ipd_contractorcompany eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.owners.size) parts.push(`(${Array.from(f.owners).map((x) => `_ownerid_value eq '${odEsc(x)}'`).join(' or ')})`);
  if (f.admissionStatus) parts.push(`cpg_admissionstatus eq ${parseInt(f.admissionStatus, 10)}`);
  const admissionRange = buildDateRangeFilter('ipd_accommodationstartdate', f.admissionFrom, f.admissionTo, true);
  if (admissionRange) parts.push(admissionRange);
  const dischargeRange = buildDateRangeFilter('ipd_medicaldischargedate', f.dischargeFrom, f.dischargeTo, true);
  if (dischargeRange) parts.push(dischargeRange);
  return parts.join(' and ');
}

type SortKey = 'ipd_name' | 'sickleav_patientname' | 'cpg_admissionstatus' | 'ipd_diagnosis' | 'ipd_mainspecialty' | 'ipd_accommodationstartdate' | 'ipd_medicaldischargedate' | 'ipd_examinationdate' | 'auditStatus';

const SORT_ACCESSORS: Record<Exclude<SortKey, 'auditStatus'>, (r: Ipd_visits) => string> = {
  ipd_name: (r) => r.ipd_name || '',
  sickleav_patientname: (r) => r.sickleav_patientname || '',
  cpg_admissionstatus: (r) => (r.cpg_admissionstatus != null ? String(r.cpg_admissionstatus) : ''),
  ipd_diagnosis: (r) => r.ipd_diagnosis || '',
  ipd_mainspecialty: (r) => r.ipd_mainspecialty || '',
  ipd_accommodationstartdate: (r) => r.ipd_accommodationstartdate || '',
  ipd_medicaldischargedate: (r) => r.ipd_medicaldischargedate || '',
  ipd_examinationdate: (r) => r.ipd_examinationdate || '',
};

const ADMISSION_STATUS_LABEL: Record<number, string> = { 769380000: 'Admitted', 769380001: 'Discharged' };

export function IpdList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Ipd_visitsService.getAll({ select: VISIT_SELECT_FIELDS, orderBy: ['ipd_examinationdate desc'], top: TOP_ROWS, skipToken }),
  );

  const [auditMap, setAuditMap] = useState<Map<string, Cpg_egy_ipdmedicalaudits>>(new Map());
  const [auditsLoading, setAuditsLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const [search, setSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [auditTeamFilter, setAuditTeamFilter] = useState('');
  const [auditors, setAuditors] = useState<Set<string>>(new Set());
  const [owners, setOwners] = useState<Set<string>>(new Set());
  const [admissionStatus, setAdmissionStatus] = useState('');
  const [specialties, setSpecialties] = useState<Set<string>>(new Set());
  const [floors, setFloors] = useState<Set<string>>(new Set());
  const [actualClasses, setActualClasses] = useState<Set<string>>(new Set());
  const [effectiveClasses, setEffectiveClasses] = useState<Set<string>>(new Set());
  const [businessUnits, setBusinessUnits] = useState<Set<string>>(new Set());
  const [contractorCompanies, setContractorCompanies] = useState<Set<string>>(new Set());
  const [auditDateFrom, setAuditDateFrom] = useState('');
  const [auditDateTo, setAuditDateTo] = useState('');
  const [admissionFrom, setAdmissionFrom] = useState('');
  const [admissionTo, setAdmissionTo] = useState('');
  const [dischargeFrom, setDischargeFrom] = useState('');
  const [dischargeTo, setDischargeTo] = useState('');

  const [sortKey, setSortKey] = useState<SortKey>('ipd_examinationdate');
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const today = localDateKey();

  function loadAudits() {
    setAuditsLoading(true);
    fetchAllPages<Cpg_egy_ipdmedicalaudits>((skipToken) =>
      Cpg_egy_ipdmedicalauditsService.getAll({ select: AUDIT_SELECT_FIELDS, filter: 'statecode eq 0', maxPageSize: 5000, skipToken }),
    )
      .then((auditRows) => {
        setAuditMap(new Map(auditRows.filter((a) => a._cpg_ipdvisit_value).map((a) => [a._cpg_ipdvisit_value!, a])));
      })
      .catch((err) => toast('Load failed', err instanceof Error ? err.message : 'Could not load audit records.', 'alert'))
      .finally(() => setAuditsLoading(false));
  }

  useEffect(loadAudits, [refreshTick, toast]);

  // Filter-dropdown option lists: always computed from every visit in the table, not just the
  // TOP_ROWS default snapshot. Each list is a server-side distinct query and fills in as soon as
  // its own query returns.
  const [options, setOptions] = useState<FilterOptions>(() => cachedOptions ?? EMPTY_OPTIONS);
  // Set when the distinct queries fail, so Auditor Name falls back to the loaded audit records.
  const [auditorsFromAudits, setAuditorsFromAudits] = useState(false);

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
        if (!cancelled) setAuditorsFromAudits(true);
        try {
          const visitOptions = await loadVisitOptionsFullScan();
          if (!cancelled) setOptions((prev) => ({ ...prev, ...visitOptions }));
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

  // Fallback only: auditor options built from the joined audit map (they're audit-level, not visit-level).
  const auditorOptions = useMemo(() => {
    if (!auditorsFromAudits) return options.auditors;
    const auditorMap = new Map<string, string>();
    auditMap.forEach((a) => {
      if (a._cpg_auditorname_value) {
        const formatted = (a as unknown as Record<string, string>)[`_cpg_auditorname_value${FORMATTED}`];
        auditorMap.set(a._cpg_auditorname_value, formatted || a._cpg_auditorname_value);
      }
    });
    return sortedByLabel(auditorMap);
  }, [auditMap, auditorsFromAudits, options.auditors]);

  const [serverFilteredRows, setServerFilteredRows] = useState<Ipd_visits[] | null>(null);
  const [filtering, setFiltering] = useState(false);

  const oDataExtraFilter = useMemo(
    () =>
      buildVisitODataFilter({
        search,
        owners,
        admissionStatus,
        specialties,
        floors,
        actualClasses,
        effectiveClasses,
        businessUnits,
        contractorCompanies,
        admissionFrom,
        admissionTo,
        dischargeFrom,
        dischargeTo,
      }),
    [search, owners, admissionStatus, specialties, floors, actualClasses, effectiveClasses, businessUnits, contractorCompanies, admissionFrom, admissionTo, dischargeFrom, dischargeTo],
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
        const result = await fetchAllPages<Ipd_visits>((skipToken) =>
          Ipd_visitsService.getAll({ select: VISIT_SELECT_FIELDS, filter: oDataExtraFilter, orderBy: ['ipd_examinationdate desc'], maxPageSize: 5000, skipToken }),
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
  const dataLoading = loading || filtering || auditsLoading;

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
        [r.ipd_name, r.sickleav_patientname, r.ipd_patientcode, r.ipd_diagnosis, r.ipd_mainspecialty, r.ipd_bedname, r.ipd_floor, r.ipd_bu, r.cpg_phonenumber, r.ipd_doctorname]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const audit = auditMap.get(r.ipd_visitid);
      const isAudited = !!audit;
      const matchesAudit = !auditStatusFilter || (auditStatusFilter === 'audited' ? isAudited : !isAudited);
      const matchesTeam = !auditTeamFilter || (!!audit && String(audit.cpg_auditteam) === auditTeamFilter);
      const matchesAuditor = auditors.size === 0 || (!!audit && auditors.has(audit._cpg_auditorname_value || ''));
      const matchesOwner = owners.size === 0 || owners.has((r as WithOwnerLookup)._ownerid_value || '');
      const matchesAdmissionStatus = !admissionStatus || String(r.cpg_admissionstatus) === admissionStatus;
      const matchesSpecialty = specialties.size === 0 || specialties.has(r.ipd_mainspecialty || '');
      const matchesFloor = floors.size === 0 || floors.has(r.ipd_floor || '');
      const matchesActualClass = actualClasses.size === 0 || actualClasses.has(r.ipd_actualclass || '');
      const matchesEffectiveClass = effectiveClasses.size === 0 || effectiveClasses.has(r.ipd_effectiveclass || '');
      const matchesBusinessUnit = businessUnits.size === 0 || businessUnits.has(r.ipd_bu || '');
      const matchesContractorCompany = contractorCompanies.size === 0 || contractorCompanies.has(r.ipd_contractorcompany || '');
      const matchesAdmissionRange = !(admissionFrom || admissionTo) || (!!r.ipd_accommodationstartdate && dateInRange(clockDateKey(r.ipd_accommodationstartdate), admissionFrom, admissionTo));
      const matchesDischargeRange = !(dischargeFrom || dischargeTo) || (!!r.ipd_medicaldischargedate && dateInRange(clockDateKey(r.ipd_medicaldischargedate), dischargeFrom, dischargeTo));
      const auditDateValue = audit?.cpg_auditdate || audit?.modifiedon;
      const matchesAuditDate = !(auditDateFrom || auditDateTo) || (!!auditDateValue && dateInRange(localDateKey(auditDateValue), auditDateFrom, auditDateTo));
      const ok =
        matchesSearch &&
        matchesAudit &&
        matchesTeam &&
        matchesAuditor &&
        matchesOwner &&
        matchesAdmissionStatus &&
        matchesSpecialty &&
        matchesFloor &&
        matchesActualClass &&
        matchesEffectiveClass &&
        matchesBusinessUnit &&
        matchesContractorCompany &&
        matchesAdmissionRange &&
        matchesDischargeRange &&
        matchesAuditDate;
      if (ok) {
        if (isAudited) audited++;
        else pending++;
      }
      return ok;
    });
    return { rows: result, audited, pending };
  }, [
    sourceRows,
    auditMap,
    search,
    auditStatusFilter,
    auditTeamFilter,
    auditors,
    owners,
    admissionStatus,
    specialties,
    floors,
    actualClasses,
    effectiveClasses,
    businessUnits,
    contractorCompanies,
    admissionFrom,
    admissionTo,
    dischargeFrom,
    dischargeTo,
    auditDateFrom,
    auditDateTo,
  ]);

  const sorted = useMemo(() => {
    if (sortKey === 'auditStatus') {
      return filtered.rows.slice().sort((a, b) => {
        const va = auditMap.has(a.ipd_visitid) ? '1' : '0';
        const vb = auditMap.has(b.ipd_visitid) ? '1' : '0';
        return va < vb ? -sortDir : va > vb ? sortDir : 0;
      });
    }
    const accessor = SORT_ACCESSORS[sortKey];
    return filtered.rows.slice().sort((a, b) => {
      const va = accessor(a);
      const vb = accessor(b);
      return va < vb ? -sortDir : va > vb ? sortDir : 0;
    });
  }, [filtered.rows, sortKey, sortDir, auditMap]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function resetFilters() {
    setSearch('');
    setAuditStatusFilter('');
    setAuditTeamFilter('');
    setAuditors(new Set());
    setOwners(new Set());
    setAdmissionStatus('');
    setSpecialties(new Set());
    setFloors(new Set());
    setActualClasses(new Set());
    setEffectiveClasses(new Set());
    setBusinessUnits(new Set());
    setContractorCompanies(new Set());
    setAuditDateFrom('');
    setAuditDateTo('');
    setAdmissionFrom('');
    setAdmissionTo('');
    setDischargeFrom('');
    setDischargeTo('');
    setPage(1);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortKey(key);
      setSortDir(1);
    }
  }

  const selectedVisit = selectedVisitId ? sourceRows.find((r) => r.ipd_visitid === selectedVisitId) || null : null;
  const selectedAudit = selectedVisitId ? auditMap.get(selectedVisitId) || null : null;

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
        if (checked) next.add(r.ipd_visitid);
        else next.delete(r.ipd_visitid);
      });
      return next;
    });
  }

  async function handleAssign(user: { id: string; label: string }) {
    const ids = Array.from(selectedIds);
    const results = await Promise.all(
      ids.map((id) => Ipd_visitsService.update(id, { 'ownerid@odata.bind': `/systemusers(${user.id})` } as never)),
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
      const count = await exportIpdToExcel(sorted, auditMap);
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
            <input className="oa-inp" placeholder="Patient, code, phone…" title="Search by visit, patient, code, phone, doctor or diagnosis" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Audit Status</label>
            <select className="oa-sel" value={auditStatusFilter} onChange={(e) => { setAuditStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="audited">✓ Audited</option>
              <option value="pending">⏳ Pending</option>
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
            <label className="oa-f-lbl">Auditor Name</label>
            <MultiCheckFilter disabled={exporting} options={auditorOptions}selected={auditors} onChange={(s) => { setAuditors(s); setPage(1); }} placeholder="All Auditors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Owner</label>
            <MultiCheckFilter disabled={exporting} options={options.owners} selected={owners} onChange={(s) => { setOwners(s); setPage(1); }} placeholder="All Owners" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Admission Status</label>
            <select className="oa-sel" value={admissionStatus} onChange={(e) => { setAdmissionStatus(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="769380000">Admitted</option>
              <option value="769380001">Discharged</option>
            </select>
          </div>
          <div className="oa-f-col range">
            <label className="oa-f-lbl">Audit Date Range</label>
            <div className="oa-date-range">
              <input type="date" className="oa-inp" max={today} value={auditDateFrom} onChange={(e) => { setAuditDateFrom(e.target.value); setPage(1); }} />
              <input type="date" className="oa-inp" min={auditDateFrom || undefined} max={today} disabled={!auditDateFrom} value={auditDateTo} onChange={(e) => { setAuditDateTo(e.target.value); setPage(1); }} />
            </div>
          </div>
          <div className="oa-f-col range">
            <label className="oa-f-lbl">Admission Date Range</label>
            <div className="oa-date-range">
              <input type="date" className="oa-inp" max={today} value={admissionFrom} onChange={(e) => { setAdmissionFrom(e.target.value); setPage(1); }} />
              <input type="date" className="oa-inp" min={admissionFrom || undefined} max={today} disabled={!admissionFrom} value={admissionTo} onChange={(e) => { setAdmissionTo(e.target.value); setPage(1); }} />
            </div>
          </div>
          <div className="oa-f-col range">
            <label className="oa-f-lbl">Discharge Range</label>
            <div className="oa-date-range">
              <input type="date" className="oa-inp" max={today} value={dischargeFrom} onChange={(e) => { setDischargeFrom(e.target.value); setPage(1); }} />
              <input type="date" className="oa-inp" min={dischargeFrom || undefined} max={today} disabled={!dischargeFrom} value={dischargeTo} onChange={(e) => { setDischargeTo(e.target.value); setPage(1); }} />
            </div>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Account</label>
            <MultiCheckFilter disabled={exporting} options={options.contractorCompanies} selected={contractorCompanies} onChange={(s) => { setContractorCompanies(s); setPage(1); }} placeholder="All Accounts" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Specialty</label>
            <MultiCheckFilter disabled={exporting} options={options.specialties} selected={specialties} onChange={(s) => { setSpecialties(s); setPage(1); }} placeholder="All Specialties" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Floor</label>
            <MultiCheckFilter disabled={exporting} options={options.floors} selected={floors} onChange={(s) => { setFloors(s); setPage(1); }} placeholder="All Floors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Actual Class</label>
            <MultiCheckFilter disabled={exporting} options={options.actualClasses} selected={actualClasses} onChange={(s) => { setActualClasses(s); setPage(1); }} placeholder="All Classes" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Eff. Class</label>
            <MultiCheckFilter disabled={exporting} options={options.effectiveClasses} selected={effectiveClasses} onChange={(s) => { setEffectiveClasses(s); setPage(1); }} placeholder="All Classes" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Business Unit</label>
            <MultiCheckFilter disabled={exporting} options={options.businessUnits} selected={businessUnits} onChange={(s) => { setBusinessUnits(s); setPage(1); }} placeholder="All Units" />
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
              title={dataLoading ? 'Waiting for data to finish refreshing…' : 'Export all currently filtered visits, their audits, Clinical Findings and Overuses to a single Excel sheet'}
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
                <option value={500}>500</option>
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
                      checked={pageRows.length > 0 && pageRows.every((r) => selectedIds.has(r.ipd_visitid))}
                      onChange={(e) => toggleAllOnPage(e.target.checked)}
                    />
                  </th>
                  <th className="sortable" onClick={() => toggleSort('ipd_name')}>Visit ID ↕</th>
                  <th className="sortable" onClick={() => toggleSort('sickleav_patientname')}>Patient ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_admissionstatus')}>Status ↕</th>
                  <th className="sortable" onClick={() => toggleSort('ipd_diagnosis')}>Diagnosis ↕</th>
                  <th className="sortable" onClick={() => toggleSort('ipd_mainspecialty')}>Specialty ↕</th>
                  <th>Floor/Bed</th>
                  <th>Class</th>
                  <th>Owner</th>
                  <th className="sortable" onClick={() => toggleSort('ipd_accommodationstartdate')}>Admission ↕</th>
                  <th className="sortable" onClick={() => toggleSort('ipd_medicaldischargedate')}>Discharge ↕</th>
                  <th className="sortable" onClick={() => toggleSort('ipd_examinationdate')}>Exam Date ↕</th>
                  <th className="sortable" onClick={() => toggleSort('auditStatus')}>Audit ↕</th>
                  <th style={{ width: 90, textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {dataLoading && (
                  <tr><td colSpan={13}><Loader label="Loading visits…" /></td></tr>
                )}
                {!dataLoading && pageRows.length === 0 && (
                  <tr><td colSpan={13} style={{ textAlign: 'center', padding: 40, color: 'var(--dim)' }}>No visits found.</td></tr>
                )}
                {!dataLoading &&
                  pageRows.map((r) => {
                    const audit = auditMap.get(r.ipd_visitid);
                    const audited = !!audit;
                    const isSelected = selectedIds.has(r.ipd_visitid);
                    const statusLabel = r.cpg_admissionstatus != null ? Ipd_visitscpg_admissionstatus[r.cpg_admissionstatus] : ADMISSION_STATUS_LABEL[r.cpg_admissionstatus as unknown as number];
                    const ownerName = (r as unknown as Record<string, string>)['_ownerid_value@OData.Community.Display.V1.FormattedValue'];
                    return (
                      <tr key={r.ipd_visitid} className={isSelected ? 'selected' : undefined}>
                        <td className="oa-chk-cell">
                          <input
                            type="checkbox"
                            className="oa-chk-inp"
                            checked={isSelected}
                            onChange={(e) => toggleRowSelected(r.ipd_visitid, e.target.checked)}
                          />
                        </td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{r.ipd_name || '–'}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{r.sickleav_patientname || '–'}</div>
                          <div style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'var(--mono)' }}>{r.ipd_patientcode || ''}</div>
                        </td>
                        <td>{statusLabel ? <span className="oa-badge blue">{statusLabel}</span> : '–'}</td>
                        <td><div className="oa-diag" title={r.ipd_diagnosis || ''}>{r.ipd_diagnosis || '–'}</div></td>
                        <td>
                          <span className="oa-badge blue">{r.ipd_mainspecialty || '–'}</span>
                          <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>{r.ipd_bu || '–'}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: 11 }}>{r.ipd_floor || '–'}</div>
                          <div style={{ fontSize: 10, fontFamily: 'var(--mono)' }}>{r.ipd_bedname || '–'}</div>
                        </td>
                        <td>
                          <div style={{ fontSize: 11 }}>{r.ipd_actualclass || '–'}</div>
                          <div style={{ fontSize: 10, color: 'var(--muted)' }}>Eff: {r.ipd_effectiveclass || '–'}</div>
                        </td>
                        <td>{ownerName || '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatClockDate(r.ipd_accommodationstartdate)}</td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatClockDate(r.ipd_medicaldischargedate)}</td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatClockDate(r.ipd_examinationdate)}</td>
                        <td>
                          {audited ? <span className="oa-badge green">✓ Audited</span> : <span className="oa-badge gray">⏳ Pending</span>}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button className={`oa-obtn${audited ? ' edit' : ''}`} onClick={() => setSelectedVisitId(r.ipd_visitid)}>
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

      {selectedVisit && (
        <IpdAuditModal
          visit={selectedVisit}
          audit={selectedAudit}
          onClose={() => setSelectedVisitId(null)}
          onSaved={() => {
            setSelectedVisitId(null);
            handleRefresh();
          }}
          onDeactivated={() => {
            setSelectedVisitId(null);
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
