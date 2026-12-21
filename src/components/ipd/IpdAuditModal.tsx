import { useEffect, useMemo, useState } from 'react';
import type { Ipd_visits } from '../../generated/models/Ipd_visitsModel';
import type { Cpg_egy_ipdmedicalaudits, Cpg_egy_ipdmedicalauditsBase } from '../../generated/models/Cpg_egy_ipdmedicalauditsModel';
import {
  Cpg_egy_ipdmedicalauditscpg_clinicalassessment,
  Cpg_egy_ipdmedicalauditscpg_comprehensiveopportunity,
  Cpg_egy_ipdmedicalauditscpg_cpgcompliancestatus,
  Cpg_egy_ipdmedicalauditscpg_discharge,
  Cpg_egy_ipdmedicalauditscpg_finaldiagnosis,
  Cpg_egy_ipdmedicalauditscpg_handover,
  Cpg_egy_ipdmedicalauditscpg_history,
  Cpg_egy_ipdmedicalauditscpg_icd10accuracy,
  Cpg_egy_ipdmedicalauditscpg_icdchosen,
  Cpg_egy_ipdmedicalauditscpg_isavteassessmentavailableforthepatient,
  Cpg_egy_ipdmedicalauditscpg_isthecoagulationstatuscorrect,
  Cpg_egy_ipdmedicalauditscpg_isthevtescoreaccurate,
  Cpg_egy_ipdmedicalauditscpg_managementplanpresence,
  Cpg_egy_ipdmedicalauditscpg_managementplanquality,
  Cpg_egy_ipdmedicalauditscpg_morbiditytriggertypes,
  Cpg_egy_ipdmedicalauditscpg_operativenotes,
  Cpg_egy_ipdmedicalauditscpg_operativenotesmatchoperationcode,
  Cpg_egy_ipdmedicalauditscpg_patientclinicaloutcome,
  Cpg_egy_ipdmedicalauditscpg_postoperativeinstructionsdocumentedandclear,
  Cpg_egy_ipdmedicalauditscpg_preanesthesiadocumentation,
  Cpg_egy_ipdmedicalauditscpg_provisionaldiagnosis,
} from '../../generated/models/Cpg_egy_ipdmedicalauditsModel';
import { Cpg_egy_ipdmedicalauditsService } from '../../dataverse/services';
import { Cpg_overusesService } from '../../dataverse/services';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import { Cpg_clinicalfindingsService } from '../../dataverse/services';
import { Cpg_clinicalfindingscpg_correctiveactionstatus, Cpg_clinicalfindingscpg_findingcategory, Cpg_clinicalfindingscpg_findingseverity, Cpg_clinicalfindingscpg_preventiveactionstatus } from '../../generated/models/Cpg_clinicalfindingsModel';
import { SearchableSelect, type SelectOption } from '../common/SearchableSelect';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { searchDoctors } from '../../hooks/useRefLists';
import { SystemusersService } from '../../dataverse/services';
import { useToast } from '../Toast';
import { Loader } from '../common/Loader';
import { useConfirm } from '../../hooks/useConfirm';
import { enumToOptions, YES_NO_OPTIONS } from '../opd/enumOptions';
import { formatDate, formatClockDate } from '../../utils/format';

interface IpdAuditModalProps {
  visit: Ipd_visits;
  audit: Cpg_egy_ipdmedicalaudits | null;
  onClose: () => void;
  onSaved: (visitId: string) => void;
  onDeactivated: (visitId: string) => void;
}

type YesNo = boolean | null;

interface FormState {
  auditTeam: string;
  provisionalDiagnosis: string;
  finalDiagnosis: string;
  patientClinicalOutcome: string;
  icdChosen: string;
  icd10Accuracy: string;
  cpgComplianceStatus: string;
  dayReadmission: YesNo;
  history: string;
  clinicalAssessment: string;
  handover: string;
  discharge: string;
  managementPlanPresence: string;
  managementPlanQuality: string;
  managementPlanComment: string;
  vteAssessmentAvailable: string;
  coagulationStatusCorrect: string;
  vteScoreAccurate: string;
  morbidityTrigger: YesNo;
  morbidityDiscussed: YesNo;
  morbidityFinalized: YesNo;
  morbidityTriggerTypes: Set<string>;
  comprehensiveOpportunity: Set<string>;
  comprehensiveCallToAction: string;
  operativeCase: YesNo;
  preAnesthesiaDocumentation: string;
  operativeNotesMatchOperationCode: string;
  auditorCommentsOnOrNotes: string;
  indicationForSurgeryDocumentation: YesNo;
  operativeNotes: string;
  postOperativeInstructions: string;
  auditNotes: string;
}

interface OveruseRow {
  key: string;
  id?: string;
  isNew: boolean;
  overuse: YesNo;
  category: string;
  reason: string;
  documentationGap: YesNo;
  auditorComment: string;
  physicianReply: string;
}

interface FindingRow {
  key: string;
  id?: string;
  isNew: boolean;
  findingText: string;
  category: string;
  severity: string;
  repeated: YesNo;
  correctiveAction: string;
  responsible: SelectOption | null;
  correctiveOwner: SelectOption | null;
  correctiveStatus: string;
  preventiveAction: string;
  preventiveOwner: SelectOption | null;
  preventiveStatus: string;
  /** True while Prev. Status holds the unsaved default set by typing a Prev. Action. */
  preventiveStatusAuto?: boolean;
}

function newOveruseRow(key: string): OveruseRow {
  return { key, isNew: true, overuse: true, category: '', reason: '', documentationGap: null, auditorComment: '', physicianReply: '' };
}
// Default for Corr. Status on a new clinical finding, and for Prev. Status once Prev. Action is filled in: 'New' (cpg_clinicalfindingactionstatus).
const DEFAULT_ACTION_STATUS = '415920000';
// Typing the first Prev. Action sets an empty Prev. Status to New; deleting that action again
// (before the user picks a status) takes the default back off.
function preventiveActionChange(row: FindingRow, value: string): Partial<FindingRow> {
  if (value && !row.preventiveAction && !row.preventiveStatus) return { preventiveAction: value, preventiveStatus: DEFAULT_ACTION_STATUS, preventiveStatusAuto: true };
  if (!value && row.preventiveStatusAuto) return { preventiveAction: value, preventiveStatus: '', preventiveStatusAuto: false };
  return { preventiveAction: value };
}
function newFindingRow(key: string): FindingRow {
  return { key, isNew: true, findingText: '', responsible: null, category: '', severity: '', repeated: false, correctiveAction: '', correctiveOwner: null, correctiveStatus: DEFAULT_ACTION_STATUS, preventiveAction: '', preventiveOwner: null, preventiveStatus: '' };
}

function ynValue(v: YesNo): string {
  return v === true ? 'true' : v === false ? 'false' : '';
}
function parseYn(v: string): YesNo {
  return v === '' ? null : v === 'true';
}
function lookupOption(id?: string, label?: string): SelectOption | null {
  return id ? { id, label: label || id } : null;
}

const MAX_TEXT_LEN = 2000;

function initialForm(a: Cpg_egy_ipdmedicalaudits | null): FormState {
  if (!a) {
    return {
      auditTeam: '',
      provisionalDiagnosis: '',
      finalDiagnosis: '',
      patientClinicalOutcome: '',
      icdChosen: '',
      icd10Accuracy: '',
      cpgComplianceStatus: '',
      dayReadmission: null,
      history: '',
      clinicalAssessment: '',
      handover: '',
      discharge: '',
      managementPlanPresence: '',
      managementPlanQuality: '',
      managementPlanComment: '',
      vteAssessmentAvailable: '',
      coagulationStatusCorrect: '',
      vteScoreAccurate: '',
      morbidityTrigger: null,
      morbidityDiscussed: null,
      morbidityFinalized: null,
      morbidityTriggerTypes: new Set(),
      comprehensiveOpportunity: new Set(),
      comprehensiveCallToAction: '',
      operativeCase: false,
      preAnesthesiaDocumentation: '',
      operativeNotesMatchOperationCode: '',
      auditorCommentsOnOrNotes: '',
      indicationForSurgeryDocumentation: null,
      operativeNotes: '',
      postOperativeInstructions: '',
      auditNotes: '',
    };
  }
  return {
    auditTeam: a.cpg_auditteam != null ? String(a.cpg_auditteam) : '',
    provisionalDiagnosis: a.cpg_provisionaldiagnosis != null ? String(a.cpg_provisionaldiagnosis) : '',
    finalDiagnosis: a.cpg_finaldiagnosis != null ? String(a.cpg_finaldiagnosis) : '',
    patientClinicalOutcome: a.cpg_patientclinicaloutcome != null ? String(a.cpg_patientclinicaloutcome) : '',
    icdChosen: a.cpg_icdchosen != null ? String(a.cpg_icdchosen) : '',
    icd10Accuracy: a.cpg_icd10accuracy != null ? String(a.cpg_icd10accuracy) : '',
    cpgComplianceStatus: a.cpg_cpgcompliancestatus != null ? String(a.cpg_cpgcompliancestatus) : '',
    dayReadmission: a.cpg_dayreadmission ?? null,
    history: a.cpg_history != null ? String(a.cpg_history) : '',
    clinicalAssessment: a.cpg_clinicalassessment != null ? String(a.cpg_clinicalassessment) : '',
    handover: a.cpg_handover != null ? String(a.cpg_handover) : '',
    discharge: a.cpg_discharge != null ? String(a.cpg_discharge) : '',
    managementPlanPresence: a.cpg_managementplanpresence != null ? String(a.cpg_managementplanpresence) : '',
    managementPlanQuality: a.cpg_managementplanquality != null ? String(a.cpg_managementplanquality) : '',
    managementPlanComment: a.cpg_managementplancomment || '',
    vteAssessmentAvailable: a.cpg_isavteassessmentavailableforthepatient != null ? String(a.cpg_isavteassessmentavailableforthepatient) : '',
    coagulationStatusCorrect: a.cpg_isthecoagulationstatuscorrect != null ? String(a.cpg_isthecoagulationstatuscorrect) : '',
    vteScoreAccurate: a.cpg_isthevtescoreaccurate != null ? String(a.cpg_isthevtescoreaccurate) : '',
    morbidityTrigger: a.cpg_morbiditytrigger ?? null,
    morbidityDiscussed: a.cpg_morbiditydiscussed ?? null,
    morbidityFinalized: a.cpg_morbidityfinalized ?? null,
    morbidityTriggerTypes: new Set((a.cpg_morbiditytriggertypes || []).map((v) => String(v))),
    comprehensiveOpportunity: new Set((a.cpg_comprehensiveopportunity || []).map((v) => String(v))),
    comprehensiveCallToAction: a.cpg_comprehensivecalltoaction ? a.cpg_comprehensivecalltoaction.substring(0, 10) : '',
    operativeCase: a.cpg_operativecase ?? false,
    preAnesthesiaDocumentation: a.cpg_preanesthesiadocumentation != null ? String(a.cpg_preanesthesiadocumentation) : '',
    operativeNotesMatchOperationCode: a.cpg_operativenotesmatchoperationcode != null ? String(a.cpg_operativenotesmatchoperationcode) : '',
    auditorCommentsOnOrNotes: a.cpg_auditorcommentsonornotes || '',
    indicationForSurgeryDocumentation: a.cpg_indicationforsurgerydocumentation ?? null,
    operativeNotes: a.cpg_operativenotes != null ? String(a.cpg_operativenotes) : '',
    postOperativeInstructions: a.cpg_postoperativeinstructionsdocumentedandclear != null ? String(a.cpg_postoperativeinstructionsdocumentedandclear) : '',
    auditNotes: a.cpg_auditnotes || '',
  };
}

export function IpdAuditModal({ visit, audit, onClose, onSaved, onDeactivated }: IpdAuditModalProps) {
  const toast = useToast();
  const [tab, setTab] = useState<'audit' | 'overuse' | 'finding'>('audit');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<FormState>(() => initialForm(audit));
  const [overuseRows, setOveruseRows] = useState<OveruseRow[]>([]);
  const [deletedOveruseIds, setDeletedOveruseIds] = useState<string[]>([]);
  const [overuseLoading, setOveruseLoading] = useState(!!audit);
  const [findingRows, setFindingRows] = useState<FindingRow[]>([]);
  const [deletedFindingIds, setDeletedFindingIds] = useState<string[]>([]);
  const [findingLoading, setFindingLoading] = useState(!!audit);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [askConfirm, confirmDialog] = useConfirm();

  // Fallback for "Audited by" when the record came back without the lookup's FormattedValue
  // annotation: resolve the auditor's name directly, as the OPD/ER modals do.
  const auditorId = audit?._cpg_auditorname_value;
  const hasFormattedAuditor = !!(audit as unknown as Record<string, string> | null)?.['_cpg_auditorname_value@OData.Community.Display.V1.FormattedValue'];
  const [auditorLookup, setAuditorLookup] = useState<{ id: string; name: string } | null>(null);
  const auditorLookupName = auditorLookup && auditorLookup.id === auditorId ? auditorLookup.name : undefined;
  useEffect(() => {
    if (!auditorId || hasFormattedAuditor) return;
    let cancelled = false;
    SystemusersService.get(auditorId, { select: ['systemuserid', 'fullname'] }).then((res) => {
      if (!cancelled && res.success && res.data.fullname) setAuditorLookup({ id: auditorId, name: res.data.fullname });
    });
    return () => {
      cancelled = true;
    };
  }, [auditorId, hasFormattedAuditor]);

  const isAudited = !!audit;
  // The Comprehensive Opportunity section is a one-time entry in the legacy tool: once a call
  // to action date has been recorded, both it and the opportunity picklist lock for this record.
  const comprehensiveLocked = !!(audit?.cpg_comprehensivecalltoaction || (audit?.cpg_comprehensiveopportunity && audit.cpg_comprehensiveopportunity.length));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initialForm(audit));
    setTab('audit');

    if (!audit) {
      setOveruseRows([]);
      setFindingRows([]);
      setOveruseLoading(false);
      setFindingLoading(false);
      return;
    }
    let cancelled = false;
    setOveruseLoading(true);
    Cpg_overusesService.getAll({
      select: ['cpg_overuseid', 'cpg_overuse', 'cpg_overusecategory', 'cpg_overusereason', 'cpg_documentationgap', 'cpg_auditorcomment', 'cpg_physicianreply'],
      filter: `_cpg_patient_value eq '${audit.cpg_egy_ipdmedicalauditid}'`,
    }).then((res) => {
      if (cancelled) return;
      const rows: OveruseRow[] = res.success
        ? res.data.map((ou) => ({
            key: ou.cpg_overuseid,
            id: ou.cpg_overuseid,
            isNew: false,
            overuse: ou.cpg_overuse ?? null,
            category: ou.cpg_overusecategory != null ? String(ou.cpg_overusecategory) : '',
            reason: ou.cpg_overusereason != null ? String(ou.cpg_overusereason) : '',
            documentationGap: ou.cpg_documentationgap ?? null,
            auditorComment: ou.cpg_auditorcomment || '',
            physicianReply: ou.cpg_physicianreply || '',
          }))
        : [];
      setOveruseRows(rows);
      setDeletedOveruseIds([]);
      setOveruseLoading(false);
    });

    setFindingLoading(true);
    Cpg_clinicalfindingsService.getAll({
      select: ['cpg_clinicalfindingid', 'cpg_findingtext', 'cpg_findingcategory', 'cpg_findingseverity', 'cpg_findingrepeated', 'cpg_correctiveaction', 'cpg_preventiveaction', '_cpg_correctivetaskowner_value', '_cpg_preventivetaskowner_value', '_cpg_responsible_value', 'cpg_correctiveactionstatus', 'cpg_preventiveactionstatus'],
      filter: `_cpg_egy_ipdmedicalaudit_value eq '${audit.cpg_egy_ipdmedicalauditid}'`,
    }).then((res) => {
      if (cancelled) return;
      const rows: FindingRow[] = res.success
        ? res.data.map((cf) => ({
            key: cf.cpg_clinicalfindingid,
            id: cf.cpg_clinicalfindingid,
            isNew: false,
            findingText: cf.cpg_findingtext || '',
            category: cf.cpg_findingcategory != null ? String(cf.cpg_findingcategory) : '',
            severity: cf.cpg_findingseverity != null ? String(cf.cpg_findingseverity) : '',
            repeated: cf.cpg_findingrepeated ?? null,
            correctiveAction: cf.cpg_correctiveaction || '',
            responsible: lookupOption(cf._cpg_responsible_value),
            correctiveOwner: lookupOption(cf._cpg_correctivetaskowner_value),
            correctiveStatus: cf.cpg_correctiveactionstatus != null ? String(cf.cpg_correctiveactionstatus) : '',
            preventiveAction: cf.cpg_preventiveaction || '',
            preventiveOwner: lookupOption(cf._cpg_preventivetaskowner_value),
            preventiveStatus: cf.cpg_preventiveactionstatus != null ? String(cf.cpg_preventiveactionstatus) : '',
          }))
        : [];
      setFindingRows(rows);
      setDeletedFindingIds([]);
      setFindingLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [audit]);

  // Owner names for Corrective/Preventive Task Owner are id-only until resolved — a targeted
  // fetch swaps in the real display name once it's known (same pattern as Doctor Name elsewhere).
  useEffect(() => {
    const ids = new Set<string>();
    findingRows.forEach((r) => {
      if (r.responsible && r.responsible.label === r.responsible.id) ids.add(r.responsible.id);
      if (r.correctiveOwner && r.correctiveOwner.label === r.correctiveOwner.id) ids.add(r.correctiveOwner.id);
      if (r.preventiveOwner && r.preventiveOwner.label === r.preventiveOwner.id) ids.add(r.preventiveOwner.id);
    });
    if (!ids.size) return;
    let cancelled = false;
    Promise.all(Array.from(ids).map((id) => SystemusersService.get(id, { select: ['systemuserid', 'fullname'] }))).then((results) => {
      if (cancelled) return;
      const nameById = new Map<string, string>();
      results.forEach((r) => {
        if (r.success && r.data.fullname) nameById.set(r.data.systemuserid, r.data.fullname);
      });
      if (!nameById.size) return;
      setFindingRows((prev) =>
        prev.map((row) => ({
          ...row,
          responsible: row.responsible && nameById.has(row.responsible.id) ? { id: row.responsible.id, label: nameById.get(row.responsible.id)! } : row.responsible,
          correctiveOwner: row.correctiveOwner && nameById.has(row.correctiveOwner.id) ? { id: row.correctiveOwner.id, label: nameById.get(row.correctiveOwner.id)! } : row.correctiveOwner,
          preventiveOwner: row.preventiveOwner && nameById.has(row.preventiveOwner.id) ? { id: row.preventiveOwner.id, label: nameById.get(row.preventiveOwner.id)! } : row.preventiveOwner,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findingRows.length]);

  function clearErrors(keys: string[]) {
    setErrors((prev) => {
      if (!keys.some((k) => k in prev)) return prev;
      const rest = { ...prev };
      keys.forEach((k) => delete rest[k]);
      return rest;
    });
  }
  // ' oa-invalid' when `key` failed the last save attempt — appended to the field wrapper's class.
  const inv = (key: string) => (errors[key] ? ' oa-invalid' : '');
  const tabHasErr = (prefix: string) => Object.keys(errors).some((k) => (prefix ? k.startsWith(prefix) : !k.includes(':')));

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearErrors([key]);
  }

  function setComprehensiveOpportunity(next: Set<string>) {
    setForm((prev) => {
      if (next.size > 0) {
        if (prev.comprehensiveCallToAction) return { ...prev, comprehensiveOpportunity: next };
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return { ...prev, comprehensiveOpportunity: next, comprehensiveCallToAction: d.toISOString().substring(0, 10) };
      }
      return { ...prev, comprehensiveOpportunity: next, comprehensiveCallToAction: '' };
    });
  }

  function addOveruseRow() {
    setOveruseRows((prev) => [...prev, newOveruseRow(`new-${Date.now()}-${prev.length}`)]);
  }
  function removeOveruseRow(key: string) {
    setOveruseRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedOveruseIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateOveruseRow(key: string, patch: Partial<OveruseRow>) {
    setOveruseRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `ou:${key}:${field}`));
  }

  function addFindingRow() {
    setFindingRows((prev) => [...prev, newFindingRow(`new-${Date.now()}-${prev.length}`)]);
  }
  function removeFindingRow(key: string) {
    setFindingRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedFindingIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateFindingRow(key: string, patch: Partial<FindingRow>) {
    setFindingRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `cf:${key}:${field}`));
  }

  // Collects every failing field at once so they can all be highlighted; returns the message for
  // the first one (Audit Record fields first, then Clinical Findings, then Overuses).
  function validate(): string | null {
    const next: Record<string, string> = {};
    if (!form.auditTeam) next.auditTeam = 'Audit Team is required';
    if (!form.provisionalDiagnosis) next.provisionalDiagnosis = 'Provisional Diagnosis is required';
    if (!form.finalDiagnosis) next.finalDiagnosis = 'Final Diagnosis is required';
    if (!form.icdChosen) next.icdChosen = 'ICD Chosen is required';
    const managementCommentIsRequired =
      form.managementPlanPresence === '769380001' ||
      (form.managementPlanPresence === '769380000' && form.managementPlanQuality === '769380001');
    if (managementCommentIsRequired && !form.managementPlanComment.trim()) {
      next.managementPlanComment = 'Comment is required when Management Plan is Absent or Quality is Inadequate';
    }
    if (
      form.operativeCase === true &&
      (form.operativeNotesMatchOperationCode === '769380001' || form.operativeNotesMatchOperationCode === '769380002') &&
      !form.auditorCommentsOnOrNotes.trim()
    ) {
      next.auditorCommentsOnOrNotes = 'Auditor Comments on OR Notes is required';
    }
    if (form.managementPlanComment.length > MAX_TEXT_LEN) next.managementPlanComment = `Management Plan Comment: maximum allowed length is ${MAX_TEXT_LEN} characters`;
    if (form.auditorCommentsOnOrNotes.length > MAX_TEXT_LEN) next.auditorCommentsOnOrNotes = `Auditor Comments on OR Notes: maximum allowed length is ${MAX_TEXT_LEN} characters`;
    if (form.auditNotes.length > MAX_TEXT_LEN) next.auditNotes = `Audit Notes: maximum allowed length is ${MAX_TEXT_LEN} characters`;

    findingRows.forEach((r, i) => {
      const row = `(Finding row ${i + 1})`;
      if (!r.findingText.trim()) next[`cf:${r.key}:findingText`] = `Finding is required ${row}`;
      if (!r.responsible) next[`cf:${r.key}:responsible`] = `Responsible is required ${row}`;
      if (!r.category) next[`cf:${r.key}:category`] = `Category is required ${row}`;
      if (!r.severity) next[`cf:${r.key}:severity`] = `Severity is required ${row}`;
      if (r.repeated == null) next[`cf:${r.key}:repeated`] = `Repeat? is required ${row}`;
      if (!r.correctiveAction.trim()) next[`cf:${r.key}:correctiveAction`] = `Corr. Action is required ${row}`;
      if (!r.correctiveOwner) next[`cf:${r.key}:correctiveOwner`] = `Corr. Owner is required ${row}`;
    });
    overuseRows.forEach((r, i) => {
      if (r.overuse !== true) return;
      const row = `(Overuse row ${i + 1})`;
      if (!r.category) next[`ou:${r.key}:category`] = `Overuse Category is required ${row}`;
      if (!r.reason) next[`ou:${r.key}:reason`] = `Overuse Reason is required ${row}`;
      if (r.documentationGap == null) next[`ou:${r.key}:documentationGap`] = `Gap is required ${row}`;
      if (!r.auditorComment.trim()) next[`ou:${r.key}:auditorComment`] = `Audit Comment is required ${row}`;
    });
    setErrors(next);
    const keys = Object.keys(next);
    if (!keys.length) return null;
    const first = keys.find((k) => !k.includes(':')) ?? keys.find((k) => k.startsWith('cf:')) ?? keys[0];
    setTab(first.startsWith('cf:') ? 'finding' : first.startsWith('ou:') ? 'overuse' : 'audit');
    return next[first];
  }

  async function handleSave() {
    const err = validate();
    if (err) {
      toast(err, 'Please correct the highlighted fields.', 'alert');
      return;
    }
    setSaving(true);
    try {
      const managementPlanComment =
        form.managementPlanPresence === '769380000'
          ? form.managementPlanQuality === '769380001'
            ? form.managementPlanComment || null
            : null
          : form.managementPlanPresence === '769380001'
            ? form.managementPlanComment || null
            : null;
      const managementPlanQuality = form.managementPlanPresence === '769380000' && form.managementPlanQuality ? (parseInt(form.managementPlanQuality, 10) as never) : undefined;

      const body: Partial<Omit<Cpg_egy_ipdmedicalauditsBase, 'cpg_egy_ipdmedicalauditid'>> = {
        cpg_auditteam: parseInt(form.auditTeam, 10) as never,
        cpg_provisionaldiagnosis: parseInt(form.provisionalDiagnosis, 10) as never,
        cpg_finaldiagnosis: parseInt(form.finalDiagnosis, 10) as never,
        cpg_patientclinicaloutcome: form.patientClinicalOutcome ? (parseInt(form.patientClinicalOutcome, 10) as never) : undefined,
        cpg_icdchosen: parseInt(form.icdChosen, 10) as never,
        cpg_icd10accuracy: form.icdChosen === '769380000' && form.icd10Accuracy ? (parseInt(form.icd10Accuracy, 10) as never) : form.icdChosen === '769380001' ? (769380002 as never) : undefined,
        cpg_cpgcompliancestatus: form.cpgComplianceStatus ? (parseInt(form.cpgComplianceStatus, 10) as never) : undefined,
        cpg_dayreadmission: form.dayReadmission ?? undefined,
        cpg_history: form.history ? (parseInt(form.history, 10) as never) : undefined,
        cpg_clinicalassessment: form.clinicalAssessment ? (parseInt(form.clinicalAssessment, 10) as never) : undefined,
        cpg_handover: form.handover ? (parseInt(form.handover, 10) as never) : undefined,
        cpg_discharge: form.discharge ? (parseInt(form.discharge, 10) as never) : undefined,
        cpg_managementplanpresence: form.managementPlanPresence ? (parseInt(form.managementPlanPresence, 10) as never) : undefined,
        cpg_managementplanquality: managementPlanQuality,
        cpg_managementplancomment: managementPlanComment ?? undefined,
        cpg_isavteassessmentavailableforthepatient: form.vteAssessmentAvailable ? (parseInt(form.vteAssessmentAvailable, 10) as never) : undefined,
        cpg_isthecoagulationstatuscorrect: form.coagulationStatusCorrect ? (parseInt(form.coagulationStatusCorrect, 10) as never) : undefined,
        cpg_isthevtescoreaccurate: form.vteScoreAccurate ? (parseInt(form.vteScoreAccurate, 10) as never) : undefined,
        cpg_morbiditytrigger: form.morbidityTrigger ?? undefined,
        cpg_morbiditydiscussed: form.morbidityTrigger === true ? (form.morbidityDiscussed ?? undefined) : (null as never),
        cpg_morbidityfinalized: form.morbidityTrigger === true ? (form.morbidityFinalized ?? undefined) : (null as never),
        cpg_morbiditytriggertypes: form.morbidityTrigger === true && form.morbidityTriggerTypes.size ? (Array.from(form.morbidityTriggerTypes).map(Number) as never) : (null as never),
        cpg_comprehensiveopportunity: form.comprehensiveOpportunity.size ? (Array.from(form.comprehensiveOpportunity).map(Number) as never) : undefined,
        cpg_comprehensivecalltoaction: form.comprehensiveCallToAction || undefined,
        cpg_operativecase: form.operativeCase ?? false,
        cpg_auditnotes: form.auditNotes || (audit ? (null as never) : undefined),
      };

      if (form.operativeCase === true) {
        body.cpg_preanesthesiadocumentation = form.preAnesthesiaDocumentation ? (parseInt(form.preAnesthesiaDocumentation, 10) as never) : undefined;
        body.cpg_operativenotesmatchoperationcode = form.operativeNotesMatchOperationCode ? (parseInt(form.operativeNotesMatchOperationCode, 10) as never) : undefined;
        body.cpg_auditorcommentsonornotes =
          form.operativeNotesMatchOperationCode === '769380001' || form.operativeNotesMatchOperationCode === '769380002' ? form.auditorCommentsOnOrNotes || '' : (null as never);
        body.cpg_indicationforsurgerydocumentation = form.indicationForSurgeryDocumentation ?? undefined;
        body.cpg_operativenotes = form.operativeNotes ? (parseInt(form.operativeNotes, 10) as never) : undefined;
        body.cpg_postoperativeinstructionsdocumentedandclear = form.postOperativeInstructions ? (parseInt(form.postOperativeInstructions, 10) as never) : undefined;
      } else {
        body.cpg_preanesthesiadocumentation = null as never;
        body.cpg_operativenotesmatchoperationcode = null as never;
        body.cpg_auditorcommentsonornotes = null as never;
        body.cpg_indicationforsurgerydocumentation = null as never;
        body.cpg_operativenotes = null as never;
        body.cpg_postoperativeinstructionsdocumentedandclear = null as never;
      }

      let auditId = audit?.cpg_egy_ipdmedicalauditid;
      if (auditId) {
        const patchResult = await Cpg_egy_ipdmedicalauditsService.update(auditId, body);
        if (!patchResult.success) throw new Error(patchResult.error?.message ?? 'Save failed');
      } else {
        const createBody: Omit<Cpg_egy_ipdmedicalauditsBase, 'cpg_egy_ipdmedicalauditid'> = {
          ...(body as Omit<Cpg_egy_ipdmedicalauditsBase, 'cpg_egy_ipdmedicalauditid'>),
          cpg_name: visit.ipd_name || 'Audit',
          'cpg_IPDVisit@odata.bind': `/ipd_visits(${visit.ipd_visitid})`,
        };
        const createResult = await Cpg_egy_ipdmedicalauditsService.create(createBody);
        if (!createResult.success) throw new Error(createResult.error?.message ?? 'Save failed');
        auditId = createResult.data.cpg_egy_ipdmedicalauditid;
      }

      await Promise.all(deletedOveruseIds.map((id) => Cpg_overusesService.delete(id)));
      await Promise.all(
        overuseRows.map((row) => {
          const isYes = row.overuse === true;
          const ouBody: Record<string, unknown> = {
            cpg_overuse: row.overuse ?? null,
            cpg_overusecategory: isYes && row.category ? parseInt(row.category, 10) : null,
            cpg_overusereason: isYes && row.reason ? parseInt(row.reason, 10) : null,
            cpg_documentationgap: isYes ? row.documentationGap : null,
            cpg_auditorcomment: isYes ? row.auditorComment || null : null,
            cpg_physicianreply: isYes ? row.physicianReply || null : null,
          };
          if (row.isNew) {
            ouBody.cpg_name = `${visit.sickleav_patientname || visit.ipd_name} — Overuse`;
            ouBody.statecode = 0;
            ouBody['cpg_Patient@odata.bind'] = `/cpg_egy_ipdmedicalaudits(${auditId})`;
            return Cpg_overusesService.create(ouBody as never);
          }
          return Cpg_overusesService.update(row.id!, ouBody as never);
        }),
      );

      await Promise.all(deletedFindingIds.map((id) => Cpg_clinicalfindingsService.delete(id)));
      await Promise.all(
        findingRows.map((row) => {
          const cfBody: Record<string, unknown> = {
            cpg_findingtext: row.findingText,
            cpg_findingcategory: row.category ? parseInt(row.category, 10) : null,
            cpg_findingseverity: row.severity ? parseInt(row.severity, 10) : null,
            cpg_findingrepeated: !!row.repeated,
            cpg_correctiveaction: row.correctiveAction || null,
            cpg_preventiveaction: row.preventiveAction || null,
          };
          if (row.responsible) cfBody['cpg_Responsible@odata.bind'] = `/systemusers(${row.responsible.id})`;
          if (row.correctiveOwner) cfBody['cpg_CorrectiveTaskOwner@odata.bind'] = `/systemusers(${row.correctiveOwner.id})`;
          if (row.preventiveOwner) cfBody['cpg_PreventiveTaskOwner@odata.bind'] = `/systemusers(${row.preventiveOwner.id})`;
          if (row.correctiveStatus || !row.isNew) cfBody.cpg_correctiveactionstatus = row.correctiveStatus ? parseInt(row.correctiveStatus, 10) : null;
          if (row.preventiveStatus || !row.isNew) cfBody.cpg_preventiveactionstatus = row.preventiveStatus ? parseInt(row.preventiveStatus, 10) : null;
          if (row.isNew) {
            cfBody.cpg_name = `${visit.sickleav_patientname || visit.ipd_name} — Clinical Finding`;
            cfBody.statecode = 0;
            cfBody['cpg_EGY_IPDMedicalAudit@odata.bind'] = `/cpg_egy_ipdmedicalaudits(${auditId})`;
            return Cpg_clinicalfindingsService.create(cfBody as never);
          }
          return Cpg_clinicalfindingsService.update(row.id!, cfBody as never);
        }),
      );

      toast('Saved', 'Audit saved successfully.', 'success');
      onSaved(visit.ipd_visitid);
    } catch (err) {
      toast('Save failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate() {
    if (!audit) {
      toast('No saved audit record to deactivate yet', 'alert');
      return;
    }
    const ok = await askConfirm({
      title: 'Deactivate this record?',
      message: 'The record will be marked inactive and removed from the list.',
      confirmLabel: 'Deactivate',
      tone: 'danger',
    });
    if (!ok) return;
    setDeactivating(true);
    try {
      const result = await Cpg_egy_ipdmedicalauditsService.update(audit.cpg_egy_ipdmedicalauditid, { statecode: 1, statuscode: 2 });
      if (!result.success) throw new Error(result.error?.message ?? 'Deactivation failed');
      toast('Deactivated', 'Record deactivated successfully.', 'success');
      onDeactivated(visit.ipd_visitid);
    } catch (err) {
      toast('Deactivation failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setDeactivating(false);
    }
  }

  const auditorName = (audit as unknown as Record<string, string>)?.['_cpg_auditorname_value@OData.Community.Display.V1.FormattedValue'] || auditorLookupName;
  const auditDateDisplay = audit?.cpg_auditdate || audit?.modifiedon;

  const showIcd10Accuracy = form.icdChosen === '769380000';
  const showManagementQuality = form.managementPlanPresence === '769380000';
  const showManagementComment = (form.managementPlanPresence === '769380000' && form.managementPlanQuality === '769380001') || form.managementPlanPresence === '769380001';
  const managementCommentRequired =
    form.managementPlanPresence === '769380001' ||
    (form.managementPlanPresence === '769380000' && form.managementPlanQuality === '769380001');
  const showMorbidityDetail = form.morbidityTrigger === true;
  const showOperativeDetail = form.operativeCase === true;
  const showOrNotesComment = showOperativeDetail && (form.operativeNotesMatchOperationCode === '769380001' || form.operativeNotesMatchOperationCode === '769380002');

  const morbidityTypeOptions = useMemo(() => enumToOptions(Cpg_egy_ipdmedicalauditscpg_morbiditytriggertypes), []);
  const comprehensiveOpportunityOptions = useMemo(() => enumToOptions(Cpg_egy_ipdmedicalauditscpg_comprehensiveopportunity), []);

  return (
    <div className="oa-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {confirmDialog}
      <div className="oa-modal">
        <div className="oa-mhd">
          <div>
            <div className="oa-mht">{isAudited ? `Edit Medical Audit — ${audit?.cpg_name || ''}` : 'New Medical Audit'}</div>
            <div className="oa-mhs">
              {isAudited ? <>Audited by: {auditorName || 'Previous Auditor'}{auditDateDisplay ? ` on ${formatDate(auditDateDisplay)}` : ''}</> : '–'}
            </div>
          </div>
          <button className="oa-mcl" onClick={onClose}>✕</button>
        </div>

        <div className="oa-vbar">
          <div><div className="oa-vbl">Visit ID</div><div className="oa-vbv mo">{visit.ipd_name || '–'}</div></div>
          <div><div className="oa-vbl">Patient</div><div className="oa-vbv">{visit.sickleav_patientname || '–'}</div></div>
          <div><div className="oa-vbl">Patient Code</div><div className="oa-vbv">{visit.ipd_patientcode || '–'}</div></div>
          <div><div className="oa-vbl">Patient Phone</div><div className="oa-vbv">{visit.cpg_phonenumber || '–'}</div></div>
          <div><div className="oa-vbl">Doctor Name</div><div className="oa-vbv">{visit.ipd_doctorname || '–'}</div></div>
          <div><div className="oa-vbl">Age</div><div className="oa-vbv">{visit.cpg_patientage ?? '–'}</div></div>
          <div><div className="oa-vbl">Specialty</div><div className="oa-vbv">{visit.ipd_mainspecialty || '–'}</div></div>
          <div><div className="oa-vbl">Admission Date</div><div className="oa-vbv mo">{formatClockDate(visit.ipd_accommodationstartdate)}</div></div>
          <div><div className="oa-vbl">Financial Status</div><div className="oa-vbv" style={{ fontSize: 11 }}>{visit.ipd_financialstatus || '–'}</div></div>
          <div><div className="oa-vbl">Contractor</div><div className="oa-vbv" style={{ fontSize: 11 }}>{visit.ipd_contractorcompany || '–'}</div></div>
          <div style={{ gridColumn: 'span 2' }}><div className="oa-vbl">Diagnosis</div><div className="oa-vbv" style={{ fontSize: 11, lineHeight: 1.3 }}>{visit.ipd_diagnosis || '–'}</div></div>
        </div>

        <div className="oa-mts">
          <button className={`oa-mt${tab === 'audit' ? ' active' : ''}${tabHasErr('') ? ' has-err' : ''}`} onClick={() => setTab('audit')}>Audit Record</button>
          <button className={`oa-mt${tab === 'overuse' ? ' active' : ''}${tabHasErr('ou:') ? ' has-err' : ''}`} onClick={() => setTab('overuse')}>
            Overuse <span className="oa-tc">{overuseRows.length}</span>
          </button>
          <button className={`oa-mt${tab === 'finding' ? ' active' : ''}${tabHasErr('cf:') ? ' has-err' : ''}`} onClick={() => setTab('finding')}>
            Clinical Finding Requiring Correction <span className="oa-tc">{findingRows.length}</span>
          </button>
        </div>

        <div className="oa-mbody">
          {tab === 'audit' && (
            <div className="oa-tp active">
              <div className={`oa-fs${inv('auditTeam')}`}>
                <div className="oa-fst">Audit Team <span className="req">* Required</span></div>
                <div className="oa-yn-wrap" style={{ maxWidth: 400 }}>
                  <button type="button" className={`oa-yn-btn${form.auditTeam === '769380000' ? ' on' : ''}`} disabled={isAudited} onClick={() => setField('auditTeam', '769380000')}>
                    Risk Management
                  </button>
                  <button type="button" className={`oa-yn-btn${form.auditTeam === '769380001' ? ' on' : ''}`} disabled={isAudited} onClick={() => setField('auditTeam', '769380001')}>
                    Medical Audit
                  </button>
                </div>
                {errors.auditTeam && <div className="oa-fc-err">{errors.auditTeam}</div>}
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Diagnosis &amp; Clinical Outcome</div>
                <div className="oa-fg3">
                  <div className={`oa-fg${inv('provisionalDiagnosis')}`}>
                    <label className="oa-fl">Provisional Diagnosis <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.provisionalDiagnosis} onChange={(e) => setField('provisionalDiagnosis', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_provisionaldiagnosis).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.provisionalDiagnosis && <div className="oa-fc-err">{errors.provisionalDiagnosis}</div>}
                  </div>
                  <div className={`oa-fg${inv('finalDiagnosis')}`}>
                    <label className="oa-fl">Final Diagnosis <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.finalDiagnosis} onChange={(e) => setField('finalDiagnosis', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_finaldiagnosis).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.finalDiagnosis && <div className="oa-fc-err">{errors.finalDiagnosis}</div>}
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Patient Clinical Outcome</label>
                    <select className="oa-fc" value={form.patientClinicalOutcome} onChange={(e) => setField('patientClinicalOutcome', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_patientclinicaloutcome).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">ICD-10 Coding</div>
                <div className="oa-fg3">
                  <div className={`oa-fg${inv('icdChosen')}`}>
                    <label className="oa-fl">ICD Chosen <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.icdChosen} onChange={(e) => setField('icdChosen', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_icdchosen).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.icdChosen && <div className="oa-fc-err">{errors.icdChosen}</div>}
                  </div>
                  {showIcd10Accuracy && (
                    <div className="oa-fg">
                      <label className="oa-fl">ICD-10 Accuracy</label>
                      <select className="oa-fc" value={form.icd10Accuracy} onChange={(e) => setField('icd10Accuracy', e.target.value)}>
                        <option value="">-- Select --</option>
                        {enumToOptions(Cpg_egy_ipdmedicalauditscpg_icd10accuracy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16 }}>
                <div className="oa-fs" style={{ flex: 1 }}>
                  <div className="oa-fst">CPG Compliance</div>
                  <div className="oa-fg">
                    <label className="oa-fl">CPG Compliance Status</label>
                    <select className="oa-fc" value={form.cpgComplianceStatus} onChange={(e) => setField('cpgComplianceStatus', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_cpgcompliancestatus).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="oa-fs" style={{ flex: 1 }}>
                  <div className="oa-fst">Readmission</div>
                  <div className="oa-fg">
                    <label className="oa-fl">30 Day Readmission</label>
                    <select className="oa-fc" value={ynValue(form.dayReadmission)} onChange={(e) => setField('dayReadmission', parseYn(e.target.value))}>
                      <option value="">-- Select --</option>
                      {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Documentation Appropriateness</div>
                <div className="oa-fg3">
                  <div className="oa-fg">
                    <label className="oa-fl">History</label>
                    <select className="oa-fc" value={form.history} onChange={(e) => setField('history', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_history).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Clinical Assessment</label>
                    <select className="oa-fc" value={form.clinicalAssessment} onChange={(e) => setField('clinicalAssessment', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_clinicalassessment).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Handover</label>
                    <select className="oa-fc" value={form.handover} onChange={(e) => setField('handover', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_handover).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Discharge</label>
                    <select className="oa-fc" value={form.discharge} onChange={(e) => setField('discharge', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_discharge).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Management Plan Presence</label>
                    <select className="oa-fc" value={form.managementPlanPresence} onChange={(e) => setField('managementPlanPresence', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_managementplanpresence).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  {showManagementQuality && (
                    <div className="oa-fg">
                      <label className="oa-fl">Management Plan Quality</label>
                      <select className="oa-fc" value={form.managementPlanQuality} onChange={(e) => setField('managementPlanQuality', e.target.value)}>
                        <option value="">-- Select --</option>
                        {enumToOptions(Cpg_egy_ipdmedicalauditscpg_managementplanquality).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                  )}
                  {showManagementComment && (
                    <div className={`oa-fg s3${inv('managementPlanComment')}`}>
                      <label className="oa-fl">Management Plan Comment {managementCommentRequired && <span className="req">* Required</span>}</label>
                      <textarea className="oa-fc" rows={2} value={form.managementPlanComment} onChange={(e) => setField('managementPlanComment', e.target.value)} />
                      {errors.managementPlanComment && <div className="oa-fc-err">{errors.managementPlanComment}</div>}
                    </div>
                  )}
                  <div className="oa-fg">
                    <label className="oa-fl">Is a VTE Assessment Available for the Patient?</label>
                    <select className="oa-fc" value={form.vteAssessmentAvailable} onChange={(e) => setField('vteAssessmentAvailable', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_isavteassessmentavailableforthepatient).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Is the Coagulation Status Correct?</label>
                    <select className="oa-fc" value={form.coagulationStatusCorrect} onChange={(e) => setField('coagulationStatusCorrect', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_isthecoagulationstatuscorrect).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Is the VTE Score Accurate?</label>
                    <select className="oa-fc" value={form.vteScoreAccurate} onChange={(e) => setField('vteScoreAccurate', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_ipdmedicalauditscpg_isthevtescoreaccurate).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16 }}>
                <div className="oa-fs" style={{ flex: 1 }}>
                  <div className="oa-fst">Morbidity</div>
                  <div className="oa-fg3">
                    <div className="oa-fg">
                      <label className="oa-fl">Morbidity Trigger</label>
                      <select className="oa-fc" value={ynValue(form.morbidityTrigger)} onChange={(e) => setField('morbidityTrigger', parseYn(e.target.value))}>
                        <option value="">-- Select --</option>
                        {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                    {showMorbidityDetail && (
                      <>
                        <div className="oa-fg">
                          <label className="oa-fl">Morbidity Discussed</label>
                          <select className="oa-fc" value={ynValue(form.morbidityDiscussed)} onChange={(e) => setField('morbidityDiscussed', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </div>
                        <div className="oa-fg">
                          <label className="oa-fl">Morbidity Finalized</label>
                          <select className="oa-fc" value={ynValue(form.morbidityFinalized)} onChange={(e) => setField('morbidityFinalized', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                  {showMorbidityDetail && (
                    <div className="oa-fg" style={{ marginTop: 12 }}>
                      <label className="oa-fl">Morbidity Trigger Types <span className="oa-fl-hint">(select multiple)</span></label>
                      <MultiCheckFilter options={morbidityTypeOptions} selected={form.morbidityTriggerTypes} onChange={(s) => setField('morbidityTriggerTypes', s)} placeholder="Select Types..." />
                    </div>
                  )}
                </div>

                <div className="oa-fs" style={{ flex: 1 }}>
                  <div className="oa-fst">Comprehensive Opportunity</div>
                  <div className="oa-fg">
                    <label className="oa-fl">Comprehensive Opportunity <span className="oa-fl-hint">(select multiple)</span></label>
                    <MultiCheckFilter options={comprehensiveOpportunityOptions} selected={form.comprehensiveOpportunity} onChange={setComprehensiveOpportunity} disabled={comprehensiveLocked} placeholder="Select Opportunities..." />
                  </div>
                  <div className="oa-fg" style={{ marginTop: 12 }}>
                    <label className="oa-fl">Call to Action Date</label>
                    <input type="date" className="oa-fc" disabled={comprehensiveLocked} value={form.comprehensiveCallToAction} onChange={(e) => setField('comprehensiveCallToAction', e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Operative Documentation</div>
                <div className="oa-fg3">
                  <div className="oa-fg">
                    <label className="oa-fl">Operative Case</label>
                    <select className="oa-fc" value={form.operativeCase === true ? 'true' : 'false'} onChange={(e) => setField('operativeCase', e.target.value === 'true')}>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>
                </div>
                {showOperativeDetail && (
                  <>
                    <div className="oa-fg3" style={{ marginTop: 12 }}>
                      <div className="oa-fg">
                        <label className="oa-fl">Pre Anesthesia Documentation</label>
                        <select className="oa-fc" value={form.preAnesthesiaDocumentation} onChange={(e) => setField('preAnesthesiaDocumentation', e.target.value)}>
                          <option value="">-- Select --</option>
                          {enumToOptions(Cpg_egy_ipdmedicalauditscpg_preanesthesiadocumentation).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      <div className="oa-fg">
                        <label className="oa-fl">Operative Notes Match Operation Code?</label>
                        <select className="oa-fc" value={form.operativeNotesMatchOperationCode} onChange={(e) => setField('operativeNotesMatchOperationCode', e.target.value)}>
                          <option value="">-- Select --</option>
                          {enumToOptions(Cpg_egy_ipdmedicalauditscpg_operativenotesmatchoperationcode).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      {showOrNotesComment && (
                        <div className={`oa-fg${inv('auditorCommentsOnOrNotes')}`}>
                          <label className="oa-fl">Auditor Comments on OR Notes <span className="req">* Required</span></label>
                          <textarea className="oa-fc" value={form.auditorCommentsOnOrNotes} onChange={(e) => setField('auditorCommentsOnOrNotes', e.target.value)} />
                          {errors.auditorCommentsOnOrNotes && <div className="oa-fc-err">{errors.auditorCommentsOnOrNotes}</div>}
                        </div>
                      )}
                    </div>
                    <div className="oa-fg3" style={{ marginTop: 12 }}>
                      <div className="oa-fg">
                        <label className="oa-fl">Indication for Surgery Documentation?</label>
                        <select className="oa-fc" value={ynValue(form.indicationForSurgeryDocumentation)} onChange={(e) => setField('indicationForSurgeryDocumentation', parseYn(e.target.value))}>
                          <option value="">-- Select --</option>
                          {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      <div className="oa-fg">
                        <label className="oa-fl">Operative Notes</label>
                        <select className="oa-fc" value={form.operativeNotes} onChange={(e) => setField('operativeNotes', e.target.value)}>
                          <option value="">-- Select --</option>
                          {enumToOptions(Cpg_egy_ipdmedicalauditscpg_operativenotes).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      <div className="oa-fg">
                        <label className="oa-fl">Post Operative Instructions Documented and Clear</label>
                        <select className="oa-fc" value={form.postOperativeInstructions} onChange={(e) => setField('postOperativeInstructions', e.target.value)}>
                          <option value="">-- Select --</option>
                          {enumToOptions(Cpg_egy_ipdmedicalauditscpg_postoperativeinstructionsdocumentedandclear).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Audit Notes</div>
                <div className={`oa-fg${inv('auditNotes')}`}>
                  <label className="oa-fl">Audit Notes <span className="oa-fl-hint">({form.auditNotes.length}/{MAX_TEXT_LEN})</span></label>
                  <textarea className="oa-fc" rows={3} maxLength={MAX_TEXT_LEN} value={form.auditNotes} onChange={(e) => setField('auditNotes', e.target.value)} />
                  {errors.auditNotes && <div className="oa-fc-err">{errors.auditNotes}</div>}
                </div>
              </div>
            </div>
          )}

          {tab === 'overuse' && (
            <div className="oa-tp active">
              {overuseLoading ? (
                <div className="oa-empty-grid"><Loader label="Loading overuse records…" /></div>
              ) : overuseRows.length === 0 ? (
                <div className="oa-empty-grid">No overuse records.</div>
              ) : (
                <div className="oa-sg-wrap">
                  <table className="oa-sg">
                    <thead>
                      <tr>
                        <th>Overuse</th>
                        <th>Category <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Reason <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Gap <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Audit Comment <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Reply</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {overuseRows.map((row) => {
                        const isYes = row.overuse === true;
                        return (
                          <tr key={row.key}>
                            <td style={{ minWidth: 90 }}>
                              <select
                                className="oa-fc"
                                value={ynValue(row.overuse)}
                                onChange={(e) => {
                                  const next = parseYn(e.target.value);
                                  updateOveruseRow(row.key, next === true ? { overuse: next } : { overuse: next, category: '', reason: '', documentationGap: null, auditorComment: '', physicianReply: '' });
                                }}
                              >
                                <option value="">-- Select --</option>
                                {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                            </td>
                            <td className={inv(`ou:${row.key}:category`)} style={{ minWidth: 150 }}>
                              <select className="oa-fc" disabled={!isYes} value={row.category} onChange={(e) => updateOveruseRow(row.key, { category: e.target.value })}>
                                <option value="">-- Select --</option>
                                {enumToOptions(Cpg_overusescpg_overusecategory).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                            </td>
                            <td className={inv(`ou:${row.key}:reason`)} style={{ minWidth: 150 }}>
                              <select className="oa-fc" disabled={!isYes} value={row.reason} onChange={(e) => updateOveruseRow(row.key, { reason: e.target.value })}>
                                <option value="">-- Select --</option>
                                {enumToOptions(Cpg_overusescpg_overusereason).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                            </td>
                            <td className={inv(`ou:${row.key}:documentationGap`)} style={{ minWidth: 90 }}>
                              <select className="oa-fc" disabled={!isYes} value={ynValue(row.documentationGap)} onChange={(e) => updateOveruseRow(row.key, { documentationGap: parseYn(e.target.value) })}>
                                <option value="">-- Select --</option>
                                {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                            </td>
                            <td className={inv(`ou:${row.key}:auditorComment`)} style={{ minWidth: 160 }}>
                              <textarea className="oa-fc oa-fc-grow" rows={1} disabled={!isYes} maxLength={MAX_TEXT_LEN} value={row.auditorComment} onChange={(e) => updateOveruseRow(row.key, { auditorComment: e.target.value })} />
                            </td>
                            <td style={{ minWidth: 160 }}>
                              <textarea className="oa-fc oa-fc-grow" rows={1} disabled={!isYes} maxLength={MAX_TEXT_LEN} value={row.physicianReply} onChange={(e) => updateOveruseRow(row.key, { physicianReply: e.target.value })} />
                            </td>
                            <td>
                              <button className="oa-dr" title="Remove" onClick={() => removeOveruseRow(row.key)}>✕</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <button className="oa-arb" onClick={addOveruseRow}>+ Add Overuse Record</button>
            </div>
          )}

          {tab === 'finding' && (
            <div className="oa-tp active">
              {findingLoading ? (
                <div className="oa-empty-grid"><Loader label="Loading clinical findings…" /></div>
              ) : findingRows.length === 0 ? (
                <div className="oa-empty-grid">No findings.</div>
              ) : (
                <div className="oa-sg-wrap">
                  <table className="oa-sg">
                    <thead>
                      <tr>
                        <th>Finding <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Responsible <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Category <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Severity <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Repeat? <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Corr. Action <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Corr. Owner <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Corr. Status</th>
                        <th>Prev. Action</th>
                        <th>Prev. Owner</th>
                        <th>Prev. Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {findingRows.map((row) => (
                        <tr key={row.key}>
                          <td className={inv(`cf:${row.key}:findingText`)} style={{ minWidth: 160 }}>
                            <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.findingText} onChange={(e) => updateFindingRow(row.key, { findingText: e.target.value })} />
                          </td>
                          <td className={inv(`cf:${row.key}:responsible`)} style={{ minWidth: 180 }}>
                            <SearchableSelect value={row.responsible} onChange={(v) => updateFindingRow(row.key, { responsible: v })} search={searchDoctors} placeholder="Search user…" />
                          </td>
                          <td className={inv(`cf:${row.key}:category`)} style={{ minWidth: 150 }}>
                            <select className="oa-fc" value={row.category} onChange={(e) => updateFindingRow(row.key, { category: e.target.value })}>
                              <option value="">-- Select --</option>
                              {enumToOptions(Cpg_clinicalfindingscpg_findingcategory).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </td>
                          <td className={inv(`cf:${row.key}:severity`)} style={{ minWidth: 120 }}>
                            <select className="oa-fc" value={row.severity} onChange={(e) => updateFindingRow(row.key, { severity: e.target.value })}>
                              <option value="">-- Select --</option>
                              {enumToOptions(Cpg_clinicalfindingscpg_findingseverity).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </td>
                          <td className={inv(`cf:${row.key}:repeated`)} style={{ minWidth: 90 }}>
                            <select className="oa-fc" value={ynValue(row.repeated)} onChange={(e) => updateFindingRow(row.key, { repeated: parseYn(e.target.value) })}>
                              <option value="">-- Select --</option>
                              {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </td>
                          <td className={inv(`cf:${row.key}:correctiveAction`)} style={{ minWidth: 160 }}>
                            <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.correctiveAction} onChange={(e) => updateFindingRow(row.key, { correctiveAction: e.target.value })} />
                          </td>
                          <td className={inv(`cf:${row.key}:correctiveOwner`)} style={{ minWidth: 180 }}>
                            <SearchableSelect value={row.correctiveOwner} onChange={(v) => updateFindingRow(row.key, { correctiveOwner: v })} search={searchDoctors} placeholder="Search user…" />
                          </td>
                          <td style={{ minWidth: 130 }}>
                            <select className="oa-fc" value={row.correctiveStatus} onChange={(e) => updateFindingRow(row.key, { correctiveStatus: e.target.value })}>
                              <option value="">-- Select --</option>
                              {enumToOptions(Cpg_clinicalfindingscpg_correctiveactionstatus).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </td>
                          <td style={{ minWidth: 160 }}>
                            <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.preventiveAction} onChange={(e) => updateFindingRow(row.key, preventiveActionChange(row, e.target.value))} />
                          </td>
                          <td style={{ minWidth: 180 }}>
                            <SearchableSelect value={row.preventiveOwner} onChange={(v) => updateFindingRow(row.key, { preventiveOwner: v })} search={searchDoctors} placeholder="Search user…" />
                          </td>
                          <td style={{ minWidth: 130 }}>
                            <select className="oa-fc" value={row.preventiveStatus} onChange={(e) => updateFindingRow(row.key, { preventiveStatus: e.target.value, preventiveStatusAuto: false })}>
                              <option value="">-- Select --</option>
                              {enumToOptions(Cpg_clinicalfindingscpg_preventiveactionstatus).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          </td>
                          <td>
                            <button className="oa-dr" title="Remove" onClick={() => removeFindingRow(row.key)}>✕</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <button className="oa-arb" onClick={addFindingRow}>+ Add Clinical Finding</button>
            </div>
          )}
        </div>

        <div className="oa-mft">
          <span className="oa-sm" />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="oa-obtn danger" onClick={handleDeactivate} disabled={deactivating || saving || !audit}>
              {deactivating ? <Loader inline size="small" label="Deactivating…" /> : 'Deactivate'}
            </button>
            <button className="oa-cnb" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="oa-svb" onClick={handleSave} disabled={saving}>
              {saving ? <Loader inline size="small" label="Saving…" /> : 'Save Audit'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
