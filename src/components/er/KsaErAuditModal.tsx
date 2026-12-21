import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Cpg_ksa_ermedicalauditnotes,
  Cpg_ksa_ermedicalauditnotesBase,
} from '../../generated/models/Cpg_ksa_ermedicalauditnotesModel';
import {
  Cpg_ksa_ermedicalauditnotescpg_aiaccuracy,
  Cpg_ksa_ermedicalauditnotescpg_calltoaction,
  Cpg_ksa_ermedicalauditnotescpg_medicationappropriate,
  Cpg_ksa_ermedicalauditnotescpg_investigationappropriate,
  Cpg_ksa_ermedicalauditnotescpg_procedureappropriate,
  Cpg_ksa_ermedicalauditnotescpg_consultationappropriate,
  Cpg_ksa_ermedicalauditnotescpg_gender,
  Cpg_ksa_ermedicalauditnotescpg_opportunity,
  Cpg_ksa_ermedicalauditnotescpg_historyadequacy,
  Cpg_ksa_ermedicalauditnotescpg_chiefcomplaintadequacy,
  Cpg_ksa_ermedicalauditnotescpg_examinationadequacy,
  Cpg_ksa_ermedicalauditnotescpg_diagnosisadequacy,
  Cpg_ksa_ermedicalauditnotescpg_allergyadequacy,
  Cpg_ksa_ermedicalauditnotescpg_planofcareadequacy,
  Cpg_ksa_ermedicalauditnotescpg_dispositiondischargeadequacy,
} from '../../generated/models/Cpg_ksa_ermedicalauditnotesModel';
import { Cpg_ksa_ermedicalauditnotesService } from '../../dataverse/services';
import { Cpg_ksalostopportunitiesService } from '../../dataverse/services';
import type { Cpg_ksalostopportunities } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { Cpg_ksalostopportunitiescpg_status } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { Cpg_overusesService } from '../../dataverse/services';
import { Cpg_inappropriatemedicationsService } from '../../dataverse/services';
import { Cpg_inappropriateinvestigationsService } from '../../dataverse/services';
import { Cpg_inappropriateproceduresService } from '../../dataverse/services';
import { Cpg_inappropriateconsultationsService } from '../../dataverse/services';
import { Cpg_ttpfup_ksaermedicalauditsService } from '../../dataverse/services';
import { Cpg_riskfactor_ksaermedicalauditsService } from '../../dataverse/services';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { Cpg_clinicalfindingsService } from '../../dataverse/services';
import { Cpg_clinicalfindingscpg_correctiveactionstatus, Cpg_clinicalfindingscpg_findingcategory, Cpg_clinicalfindingscpg_findingseverity, Cpg_clinicalfindingscpg_preventiveactionstatus } from '../../generated/models/Cpg_clinicalfindingsModel';
import { Cpg_inappropriateconsultationscpg_itemflagged } from '../../generated/models/Cpg_inappropriateconsultationsModel';
import { Cpg_inappropriateprocedurescpg_itemflagged } from '../../generated/models/Cpg_inappropriateproceduresModel';
import { Cpg_inappropriateinvestigationscpg_itemflagged } from '../../generated/models/Cpg_inappropriateinvestigationsModel';
import { Cpg_ksaclvscpg_clvcategory } from '../../generated/models/Cpg_ksaclvsModel';
import { Cpg_inappropriatemedicationscpg_itemflagged } from '../../generated/models/Cpg_inappropriatemedicationsModel';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import { SystemusersService } from '../../dataverse/services';
import { BusinessunitsService } from '../../dataverse/services';
import { SearchableSelect, type SelectOption } from '../common/SearchableSelect';
import { useRefLists, searchDoctors } from '../../hooks/useRefLists';
import { useToast } from '../Toast';
import { Loader } from '../common/Loader';
import { useConfirm } from '../../hooks/useConfirm';
import { enumToOptions, YES_NO_OPTIONS } from '../opd/enumOptions';
import { formatDate, formatClockDate } from '../../utils/format';

interface KsaErAuditModalProps {
  record: Cpg_ksa_ermedicalauditnotes;
  onClose: () => void;
  onSaved: (updated: Cpg_ksa_ermedicalauditnotes) => void;
  onDeactivated: (id: string) => void;
}

type YesNo = boolean | null;

interface FormState {
  auditTeam: string;
  medicationAppropriate: string;
  investigationAppropriate: string;
  procedureAppropriate: string;
  consultationAppropriate: string;
  doctor: SelectOption | null;
  specialty: SelectOption | null;
  riskFactor1: SelectOption | null;
  riskFactor2: SelectOption | null;
  recommendationForTtpFup: SelectOption | null;

  indicationForEr: YesNo;
  consultationRequest: string;
  erOutcome: string;
  damaReason: string;
  followUpRequests: string;

  finalDiagnosis: string;
  ndDiagnosis: string;
  diagnosisValue: YesNo;
  comorbidities: YesNo;
  dispositionDischargeStatus: YesNo;
  historyAdequacy: string;
  chiefComplaintAdequacy: string;
  examinationAdequacy: string;
  diagnosisAdequacy: string;
  allergyAdequacy: string;
  planOfCareAdequacy: string;
  dispositionDischargeAdequacy: string;
  labFinding: string;
  radFinding: string;
  chiefComplain: string;
  riskFactor3: string;
  icd10DiagnosisAccuracy: YesNo;
  chiefComplain2: YesNo;
  treatmentPlan: YesNo;
  allergy: YesNo;
  clinicalExamination: YesNo;
  history: YesNo;
  aiAccuracy: string;
  servicesRequested: string;
  servicesRequired: string;
  servicesDone: string;

  recommendationForComprehensiveness: string;
  comprehensivenessDateToCall: string;
  recommendationForClinicalVariance: string;
  clinicalVarianceDateToCall: string;
  recommendationForLeakage: string;
  leakageDateToCall: string;
  ttpFupDateToCall: string;

  opportunity: string;
  callToAction: string;
  auditNotes: string;
  clinicalNotes: string;
}

// Labels come from the Dataverse choice set (Pending / Approved / Rejected).
const LO_STATUS: Record<number, string> = Cpg_ksalostopportunitiescpg_status;
const LO_TYPE_CLV = 769380001;
const LO_TYPE_CMP = 769380000;

interface LoRow {
  key: string;
  id?: string;
  isNew: boolean;
  type: number;
  status: number;
  medicalAuditComment: string;
  physicianComment: string;
  clv: SelectOption | null;
  cmp: SelectOption | null;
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

// One Inappropriate Medication row, shown under CPG Compliance when Medication Appropriate is "No".
interface MedRow {
  key: string;
  id?: string;
  isNew: boolean;
  itemFlagged: string;
  medicationName: string;
  justification: string;
}

const CHOICE_NO = '2';
// Item Flagged is fixed for this table: every row is saved as "Medication Not Appropriate".
const ITEM_FLAGGED_MEDICATION = '1';
const ITEM_FLAGGED_MEDICATION_LABEL = Cpg_inappropriatemedicationscpg_itemflagged[1];
const MAX_MEDICATION_NAME_LEN = 200;

function newMedRow(key: string): MedRow {
  return { key, isNew: true, itemFlagged: ITEM_FLAGGED_MEDICATION, medicationName: '', justification: '' };
}

// One Inappropriate Investigation row, shown under CPG Compliance when Investigation Appropriate
// is "No". The service is picked from this country's CLV list; Item Flagged is fixed.
interface InvRow {
  key: string;
  id?: string;
  isNew: boolean;
  // CLV Category (1 = Lab, 2 = Rad) narrows the Service Name search. It isn't a column on the
  // investigation table, so saved rows take it from their selected service's own category.
  category: string;
  service: SelectOption | null;
  justification: string;
}

const ITEM_FLAGGED_INVESTIGATION = 2;
const ITEM_FLAGGED_INVESTIGATION_LABEL = Cpg_inappropriateinvestigationscpg_itemflagged[2];

// One Inappropriate Procedure row, shown under CPG Compliance when Procedure Appropriate is "No".
interface ProcRow {
  key: string;
  id?: string;
  isNew: boolean;
  procedure: SelectOption | null;
  justification: string;
}

const ITEM_FLAGGED_PROCEDURE = 3;
const ITEM_FLAGGED_PROCEDURE_LABEL = Cpg_inappropriateprocedurescpg_itemflagged[3];

// One Inappropriate Consultation row, shown under CPG Compliance when Consultation Appropriate is "No".
interface ConsRow {
  key: string;
  id?: string;
  isNew: boolean;
  specialty: SelectOption | null;
  justification: string;
}

const ITEM_FLAGGED_CONSULTATION = 4;
const ITEM_FLAGGED_CONSULTATION_LABEL = Cpg_inappropriateconsultationscpg_itemflagged[4];

function newConsRow(key: string): ConsRow {
  return { key, isNew: true, specialty: null, justification: '' };
}

function newProcRow(key: string): ProcRow {
  return { key, isNew: true, procedure: null, justification: '' };
}

function newInvRow(key: string): InvRow {
  return { key, isNew: true, category: '', service: null, justification: '' };
}

function newOveruseRow(key: string): OveruseRow {
  return { key, isNew: true, overuse: true, category: '', reason: '', documentationGap: null, auditorComment: '', physicianReply: '' };
}

function ynValue(v: YesNo): string {
  return v === true ? 'true' : v === false ? 'false' : '';
}
function parseYn(v: string): YesNo {
  return v === '' ? null : v === 'true';
}

const FORMATTED = '@OData.Community.Display.V1.FormattedValue';

// Builds a picker option from a row's lookup column. Rows read through dataverseTable carry the
// lookup's display name in its FormattedValue annotation, so the field opens already showing the
// name; only when that annotation is missing does the id stand in as a placeholder label, which
// the reconciliation effects below then swap for the real name.
// One Clinical Finding Requiring Correction row (same structure as IPD's).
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

function lookupOption(row: object, field: string): SelectOption | null {
  const r = row as Record<string, unknown>;
  const id = r[field];
  if (typeof id !== 'string' || !id) return null;
  const label = r[`${field}${FORMATTED}`];
  return { id, label: typeof label === 'string' && label ? label : id };
}

function resolveOption(current: SelectOption | null, list: SelectOption[]): SelectOption | null {
  if (!current) return current;
  const match = list.find((o) => o.id === current.id);
  return match && match.label !== current.label ? match : current;
}

function initialForm(r: Cpg_ksa_ermedicalauditnotes): FormState {
  return {
    auditTeam: r.cpg_auditteam != null ? String(r.cpg_auditteam) : '',
    medicationAppropriate: r.cpg_medicationappropriate != null ? String(r.cpg_medicationappropriate) : '',
    investigationAppropriate: r.cpg_investigationappropriate != null ? String(r.cpg_investigationappropriate) : '',
    procedureAppropriate: r.cpg_procedureappropriate != null ? String(r.cpg_procedureappropriate) : '',
    consultationAppropriate: r.cpg_consultationappropriate != null ? String(r.cpg_consultationappropriate) : '',
    doctor: lookupOption(r, '_cpg_doctorname_value'),
    specialty: lookupOption(r, '_cpg_specialties_value'),
    riskFactor1: lookupOption(r, '_cpg_riskfactor1_value'),
    riskFactor2: lookupOption(r, '_cpg_riskfactor2_value'),
    recommendationForTtpFup: lookupOption(r, '_cpg_recommendationforttpfup_value'),

    indicationForEr: r.cpg_indicationforer ?? null,
    consultationRequest: r.cpg_consultationrequest != null ? String(r.cpg_consultationrequest) : '',
    erOutcome: r.cpg_eroutcome != null ? String(r.cpg_eroutcome) : '',
    damaReason: r.cpg_damareason != null ? String(r.cpg_damareason) : '',
    followUpRequests: r.cpg_followuprequests != null ? String(r.cpg_followuprequests) : '',

    finalDiagnosis: r.cpg_finaldiagnosis || '',
    ndDiagnosis: r.cpg_nddiagnosis || '',
    diagnosisValue: r.cpg_diagnosisvalue ?? null,
    comorbidities: r.cpg_comorbidities ?? null,
    // Yes/No column whose Dataverse default is No; records saved before it existed have no value, so show No.
    dispositionDischargeStatus: r.cpg_dispositiondischargestatus ?? false,
    historyAdequacy: r.cpg_historyadequacy != null ? String(r.cpg_historyadequacy) : DEFAULT_ADEQUACY,
    chiefComplaintAdequacy: r.cpg_chiefcomplaintadequacy != null ? String(r.cpg_chiefcomplaintadequacy) : DEFAULT_ADEQUACY,
    examinationAdequacy: r.cpg_examinationadequacy != null ? String(r.cpg_examinationadequacy) : DEFAULT_ADEQUACY,
    diagnosisAdequacy: r.cpg_diagnosisadequacy != null ? String(r.cpg_diagnosisadequacy) : DEFAULT_ADEQUACY,
    allergyAdequacy: r.cpg_allergyadequacy != null ? String(r.cpg_allergyadequacy) : DEFAULT_ADEQUACY,
    planOfCareAdequacy: r.cpg_planofcareadequacy != null ? String(r.cpg_planofcareadequacy) : DEFAULT_ADEQUACY,
    dispositionDischargeAdequacy: r.cpg_dispositiondischargeadequacy != null ? String(r.cpg_dispositiondischargeadequacy) : DEFAULT_ADEQUACY,
    labFinding: r.cpg_labfinding || '',
    radFinding: r.cpg_radfinding || '',
    chiefComplain: r.cpg_chiefcomplain || '',
    riskFactor3: r.cpg_riskfactor3 || '',
    icd10DiagnosisAccuracy: r.cpg_icd10diagnosisaccuracy ?? null,
    chiefComplain2: r.cpg_chiefcomplain2 ?? null,
    treatmentPlan: r.cpg_treatmentplanplanofcare ?? null,
    allergy: r.cpg_allergy ?? null,
    clinicalExamination: r.cpg_clinicalexamination ?? null,
    history: r.cpg_history ?? null,
    aiAccuracy: r.cpg_aiaccuracy != null ? String(r.cpg_aiaccuracy) : '',
    servicesRequested: r.cpg_servicesrequested != null ? String(r.cpg_servicesrequested) : '',
    servicesRequired: r.cpg_servicesrequired != null ? String(r.cpg_servicesrequired) : '',
    servicesDone: r.cpg_servicesdone != null ? String(r.cpg_servicesdone) : '',

    recommendationForComprehensiveness: r.cpg_recommendationforcomprehensiveness || '',
    comprehensivenessDateToCall: r.cpg_comprehensivenessdatetocall ? r.cpg_comprehensivenessdatetocall.substring(0, 10) : '',
    recommendationForClinicalVariance: r.cpg_recommendationforclinicalvariance || '',
    clinicalVarianceDateToCall: r.cpg_clinicalvariancedatetocall ? r.cpg_clinicalvariancedatetocall.substring(0, 10) : '',
    recommendationForLeakage: r.cpg_recommendationforleakage || '',
    leakageDateToCall: r.cpg_leakagedatetocall ? r.cpg_leakagedatetocall.substring(0, 10) : '',
    ttpFupDateToCall: r.cpg_ttpfupdatetocall ? r.cpg_ttpfupdatetocall.substring(0, 10) : '',

    opportunity: r.cpg_opportunity != null ? String(r.cpg_opportunity) : '',
    callToAction: r.cpg_calltoaction != null ? String(r.cpg_calltoaction) : '769380001',
    auditNotes: r.cpg_auditnotes || '',
    clinicalNotes: r.cpg_clinicalnotes || '',
  };
}

const LENGTH_LIMITED_FIELDS: { key: keyof FormState; label: string }[] = [
  { key: 'chiefComplain', label: 'Chief Complaint' },
  { key: 'finalDiagnosis', label: 'Final Diagnosis' },
  { key: 'auditNotes', label: 'Audit Notes' },
];
const MAX_TEXT_LEN = 2000;

// Stand-in result for a saved child row that wasn't edited, so no update request is sent.
const UNCHANGED: { success: true; error?: { message?: string } } = { success: true };

function tomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Default for every Documentation Adequacy choice (1 = Adequate).
const DEFAULT_ADEQUACY = '1';

function deduplicateDiagnosis(raw?: string): string {
  if (!raw) return '–';
  const parts = raw.includes(', ') ? raw.split(', ') : raw.split(',');
  const seen = new Set<string>();
  const unique = parts
    .map((s) => s.trim())
    .filter((s) => {
      if (!s) return false;
      const key = s.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return unique.join(', ') || '–';
}

// AI defect detection. The AI Analyzer integration fills the *AI columns, and Dataverse business
// rules then set the matching Documented field to Yes (or copy the text into Final Diagnosis).
// When the auditor overrides one of those AI-driven values on save, the field is recorded in
// cpg_aidefect and AI Accuracy becomes Inaccurate. A field only counts when its AI column has
// data, so a manual Yes changed to No is not blamed on the AI.
const AI_INACCURATE = 769380001;
const hasAi = (v?: string) => !!v?.trim();
const yesToNo = (was: boolean | null | undefined, now: YesNo) => was === true && now === false;
const AI_DEFECT_CHECKS: { label: string; changed: (r: Cpg_ksa_ermedicalauditnotes, f: FormState) => boolean }[] = [
  { label: 'History', changed: (r, f) => hasAi(r.cpg_historyai) && yesToNo(r.cpg_history, f.history) },
  { label: 'Chief Complaint', changed: (r, f) => hasAi(r.cpg_chiefcomplaintai) && yesToNo(r.cpg_chiefcomplain2, f.chiefComplain2) },
  { label: 'Clinical Examination', changed: (r, f) => hasAi(r.cpg_clinicalexaminationai) && yesToNo(r.cpg_clinicalexamination, f.clinicalExamination) },
  { label: 'Diagnosis', changed: (r, f) => hasAi(r.cpg_diagnosisai) && yesToNo(r.cpg_diagnosisvalue, f.diagnosisValue) },
  { label: 'Allergy', changed: (r, f) => hasAi(r.cpg_allergyai) && yesToNo(r.cpg_allergy, f.allergy) },
  { label: 'Treatment Plan', changed: (r, f) => hasAi(r.cpg_treatmentplanai) && yesToNo(r.cpg_treatmentplanplanofcare, f.treatmentPlan) },
  { label: 'Disposition / Discharge', changed: (r, f) => hasAi(r.cpg_dispositiondischargeai) && yesToNo(r.cpg_dispositiondischargestatus, f.dispositionDischargeStatus) },
  { label: 'Final Diagnosis', changed: (r, f) => hasAi(r.cpg_finaldiagnosisai) && hasAi(r.cpg_finaldiagnosis) && f.finalDiagnosis.trim() !== r.cpg_finaldiagnosis!.trim() },
  { label: 'ICD-10 Accuracy', changed: (r, f) => hasAi(r.cpg_icd10accuracyai) && yesToNo(r.cpg_icd10diagnosisaccuracy, f.icd10DiagnosisAccuracy) },
];

export function KsaErAuditModal({ record, onClose, onSaved, onDeactivated }: KsaErAuditModalProps) {
  const toast = useToast();
  const refLists = useRefLists();
  // Keys of saved child rows edited since the record was opened; untouched rows are not re-sent on Save.
  const dirtyRowKeys = useRef<Set<string>>(new Set());
  const [tab, setTab] = useState<'audit' | 'lo' | 'overuse' | 'finding'>('audit');
  const [form, setForm] = useState<FormState>(() => initialForm(record));
  // Recomputed on every edit so AI Accuracy flips to Inaccurate (and the defect list shows)
  // while the auditor works, not only after Save.
  const aiDefects = useMemo(() => AI_DEFECT_CHECKS.filter((c) => c.changed(record, form)).map((c) => c.label), [record, form]);
  const allAiDefects = useMemo(() => Array.from(new Set([...(record.cpg_aidefect || '').split(',').map((s) => s.trim()).filter(Boolean), ...aiDefects])), [record, aiDefects]);
  const [loRows, setLoRows] = useState<LoRow[]>([]);
  const [deletedLoIds, setDeletedLoIds] = useState<string[]>([]);
  const [loLoading, setLoLoading] = useState(true);
  const [overuseRows, setOveruseRows] = useState<OveruseRow[]>([]);
  const [deletedOveruseIds, setDeletedOveruseIds] = useState<string[]>([]);
  const [overuseLoading, setOveruseLoading] = useState(true);
  const [findingRows, setFindingRows] = useState<FindingRow[]>([]);
  const [deletedFindingIds, setDeletedFindingIds] = useState<string[]>([]);
  const [findingLoading, setFindingLoading] = useState(true);
  const [medRows, setMedRows] = useState<MedRow[]>([]);
  const [deletedMedIds, setDeletedMedIds] = useState<string[]>([]);
  const [medLoading, setMedLoading] = useState(true);
  const [invRows, setInvRows] = useState<InvRow[]>([]);
  const [deletedInvIds, setDeletedInvIds] = useState<string[]>([]);
  const [invLoading, setInvLoading] = useState(true);
  const [procRows, setProcRows] = useState<ProcRow[]>([]);
  const [deletedProcIds, setDeletedProcIds] = useState<string[]>([]);
  const [procLoading, setProcLoading] = useState(true);
  const [consRows, setConsRows] = useState<ConsRow[]>([]);
  const [deletedConsIds, setDeletedConsIds] = useState<string[]>([]);
  const [consLoading, setConsLoading] = useState(true);
  const [ttpSel, setTtpSel] = useState<Set<string>>(new Set());
  const [ttpLinks, setTtpLinks] = useState<Map<string, string>>(new Map());
  const [ttpLoading, setTtpLoading] = useState(true);
  const [riskSel, setRiskSel] = useState<Set<string>>(new Set());
  const [riskLinks, setRiskLinks] = useState<Map<string, string>>(new Map());
  const [riskLoading, setRiskLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [askConfirm, confirmDialog] = useConfirm();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isAudited = !!(record.cpg_auditdate || (record.cpg_filereviewed && record.cpg_filereviewed.includes('Yes')));
  // Like IPD, the team is fixed once an audit has been saved with one. Audits saved before this
  // field existed have no team yet, so they stay editable until one is chosen and saved.
  const auditTeamLocked = isAudited && record.cpg_auditteam != null;

  useEffect(() => {
    // Reset the whole modal's local state when a different record is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initialForm(record));
    setTab('audit');
    setErrors({});
    dirtyRowKeys.current = new Set();
    let cancelled = false;
    setLoLoading(true);
    Cpg_ksalostopportunitiesService.getAll({
      select: [
        'cpg_ksalostopportunityid',
        'cpg_status',
        'cpg_type',
        'cpg_medicalauditcomment',
        'cpg_physicianscomment',
        '_cpg_clv_value',
        '_cpg_cmp_value',
      ],
      filter: `_cpg_patienter_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
    }).then((res) => {
      if (cancelled) return;
      const rows: LoRow[] = res.success
        ? res.data.map((lo: Cpg_ksalostopportunities) => ({
            key: lo.cpg_ksalostopportunityid,
            id: lo.cpg_ksalostopportunityid,
            isNew: false,
            type: (lo.cpg_type as unknown as number) ?? LO_TYPE_CLV,
            status: (lo.cpg_status as unknown as number) ?? 769380000,
            medicalAuditComment: lo.cpg_medicalauditcomment || '',
            physicianComment: lo.cpg_physicianscomment || '',
            clv: lookupOption(lo, '_cpg_clv_value'),
            cmp: lookupOption(lo, '_cpg_cmp_value'),
          }))
        : [];
      setLoRows(rows);
      setDeletedLoIds([]);
      setLoLoading(false);
    });

    setOveruseLoading(true);
    Cpg_overusesService.getAll({
      select: ['cpg_overuseid', 'cpg_overuse', 'cpg_overusecategory', 'cpg_overusereason', 'cpg_documentationgap', 'cpg_auditorcomment', 'cpg_physicianreply'],
      filter: `_cpg_patienter_ksa_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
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

    setMedLoading(true);
    Cpg_inappropriatemedicationsService.getAll({
      select: ['cpg_inappropriatemedicationid', 'cpg_itemflagged', 'cpg_medicationname', 'cpg_justification'],
      filter: `_cpg_patienter_ksa_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
      orderBy: ['createdon asc'],
    }).then((res) => {
      if (cancelled) return;
      const rows: MedRow[] = res.success
        ? res.data.map((m) => ({
            key: m.cpg_inappropriatemedicationid,
            id: m.cpg_inappropriatemedicationid,
            isNew: false,
            itemFlagged: m.cpg_itemflagged != null ? String(m.cpg_itemflagged) : '',
            medicationName: m.cpg_medicationname || '',
            justification: m.cpg_justification || '',
          }))
        : [];
      setMedRows(rows);
      setDeletedMedIds([]);
      setMedLoading(false);
    });

    setInvLoading(true);
    Cpg_inappropriateinvestigationsService.getAll({
      select: ['cpg_inappropriateinvestigationid', 'cpg_justification', '_cpg_ksaservicename_value'],
      filter: `_cpg_patienter_ksa_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
      orderBy: ['createdon asc'],
    }).then((res) => {
      if (cancelled) return;
      const rows: InvRow[] = res.success
        ? res.data.map((r) => ({
            key: r.cpg_inappropriateinvestigationid,
            id: r.cpg_inappropriateinvestigationid,
            isNew: false,
            category: '',
            service: lookupOption(r, '_cpg_ksaservicename_value'),
            justification: r.cpg_justification || '',
          }))
        : [];
      setInvRows(rows);
      setDeletedInvIds([]);
      setInvLoading(false);
    });

    setProcLoading(true);
    Cpg_inappropriateproceduresService.getAll({
      select: ['cpg_inappropriateprocedureid', 'cpg_justification', '_cpg_procedure_value'],
      filter: `_cpg_patienter_ksa_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
      orderBy: ['createdon asc'],
    }).then((res) => {
      if (cancelled) return;
      const rows: ProcRow[] = res.success
        ? res.data.map((r) => ({
            key: r.cpg_inappropriateprocedureid,
            id: r.cpg_inappropriateprocedureid,
            isNew: false,
            procedure: lookupOption(r, '_cpg_procedure_value'),
            justification: r.cpg_justification || '',
          }))
        : [];
      setProcRows(rows);
      setDeletedProcIds([]);
      setProcLoading(false);
    });

    setConsLoading(true);
    Cpg_inappropriateconsultationsService.getAll({
      select: ['cpg_inappropriateconsultationid', 'cpg_justification', '_cpg_consultationspecialty_value'],
      filter: `_cpg_patienter_ksa_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
      orderBy: ['createdon asc'],
    }).then((res) => {
      if (cancelled) return;
      const rows: ConsRow[] = res.success
        ? res.data.map((r) => ({
            key: r.cpg_inappropriateconsultationid,
            id: r.cpg_inappropriateconsultationid,
            isNew: false,
            specialty: lookupOption(r, '_cpg_consultationspecialty_value'),
            justification: r.cpg_justification || '',
          }))
        : [];
      setConsRows(rows);
      setDeletedConsIds([]);
      setConsLoading(false);
    });

    setTtpLoading(true);
    Cpg_ttpfup_ksaermedicalauditsService.getAll({
      select: ['cpg_ttpfup_ksaermedicalauditid', '_cpg_ttpfup_value'],
      filter: `_cpg_ksa_ermedicalauditnote_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
    }).then((res) => {
      if (cancelled) return;
      const links = new Map<string, string>();
      if (res.success) for (const r of res.data) if (r._cpg_ttpfup_value && !links.has(r._cpg_ttpfup_value)) links.set(r._cpg_ttpfup_value, r.cpg_ttpfup_ksaermedicalauditid);
      setTtpLinks(links);
      setTtpSel(new Set(links.keys()));
      setTtpLoading(false);
    });

    setRiskLoading(true);
    Cpg_riskfactor_ksaermedicalauditsService.getAll({
      select: ['cpg_riskfactor_ksaermedicalauditid', '_cpg_riskfactor_value'],
      filter: `_cpg_ksa_ermedicalauditnote_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
    }).then((res) => {
      if (cancelled) return;
      const links = new Map<string, string>();
      if (res.success) for (const r of res.data) if (r._cpg_riskfactor_value && !links.has(r._cpg_riskfactor_value)) links.set(r._cpg_riskfactor_value, r.cpg_riskfactor_ksaermedicalauditid);
      setRiskLinks(links);
      setRiskSel(new Set(links.keys()));
      setRiskLoading(false);
    });

    setFindingLoading(true);
    Cpg_clinicalfindingsService.getAll({
      select: ['cpg_clinicalfindingid', 'cpg_findingtext', 'cpg_findingcategory', 'cpg_findingseverity', 'cpg_findingrepeated', 'cpg_correctiveaction', 'cpg_preventiveaction', '_cpg_correctivetaskowner_value', '_cpg_preventivetaskowner_value', '_cpg_responsible_value', 'cpg_correctiveactionstatus', 'cpg_preventiveactionstatus'],
      filter: `_cpg_ksa_ermedicalauditnote_value eq '${record.cpg_ksa_ermedicalauditnoteid}'`,
      orderBy: ['createdon asc'],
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
            responsible: lookupOption(cf, '_cpg_responsible_value'),
            correctiveOwner: lookupOption(cf, '_cpg_correctivetaskowner_value'),
            correctiveStatus: cf.cpg_correctiveactionstatus != null ? String(cf.cpg_correctiveactionstatus) : '',
            preventiveAction: cf.cpg_preventiveaction || '',
            preventiveOwner: lookupOption(cf, '_cpg_preventivetaskowner_value'),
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
  }, [record]);

  // Swaps the id-only placeholders lookupOption() set (specialty/risk factors) for their real
  // display names once the matching reference list has loaded.
  useEffect(() => {
    setForm((prev) => {
      const specialty = resolveOption(prev.specialty, refLists.specialties);
      const riskFactor1 = resolveOption(prev.riskFactor1, refLists.riskFactors);
      const riskFactor2 = resolveOption(prev.riskFactor2, refLists.riskFactors);
      const recommendationForTtpFup = resolveOption(prev.recommendationForTtpFup, refLists.ttpFups);
      if (
        specialty === prev.specialty &&
        riskFactor1 === prev.riskFactor1 &&
        riskFactor2 === prev.riskFactor2 &&
        recommendationForTtpFup === prev.recommendationForTtpFup
      ) {
        return prev;
      }
      return { ...prev, specialty, riskFactor1, riskFactor2, recommendationForTtpFup };
    });
  }, [refLists.specialties, refLists.riskFactors, refLists.ttpFups]);

  // Same reconciliation for the Lost Opportunities rows' CLV/CMP pickers.
  useEffect(() => {
    if (!refLists.ksaClvs.length && !refLists.ksaCmps.length) return;
    setLoRows((prev) => {
      let changed = false;
      const next = prev.map((row) => {
        const clv = resolveOption(row.clv, refLists.ksaClvs);
        const cmp = resolveOption(row.cmp, refLists.ksaCmps);
        if (clv === row.clv && cmp === row.cmp) return row;
        changed = true;
        return { ...row, clv, cmp };
      });
      return changed ? next : prev;
    });
  }, [refLists.ksaClvs, refLists.ksaCmps]);

  useEffect(() => {
    if (!refLists.ksaClvs.length) return;
    setInvRows((prev) => {
      let changed = false;
      const next = prev.map((row) => {
        const service = resolveOption(row.service, refLists.ksaClvs);
        const serviceCategory = row.service ? refLists.ksaClvs.find((o) => o.id === row.service!.id)?.category : undefined;
        const category = !row.category && serviceCategory != null ? String(serviceCategory) : row.category;
        if (service === row.service && category === row.category) return row;
        changed = true;
        return { ...row, service, category };
      });
      return changed ? next : prev;
    });
  }, [refLists.ksaClvs, invLoading]);

  // Corrective/Preventive owners come back id-only when no formatted name is returned; fetch their names.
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

  // Swap id-only specialty placeholders for names once the Specialties list has loaded.
  useEffect(() => {
    if (!refLists.specialties.length) return;
    setConsRows((prev) => {
      let changed = false;
      const next = prev.map((row) => {
        const specialty = resolveOption(row.specialty, refLists.specialties);
        if (specialty === row.specialty) return row;
        changed = true;
        return { ...row, specialty };
      });
      return changed ? next : prev;
    });
  }, [refLists.specialties]);

  // Swap id-only procedure placeholders for names once the Procedures list has loaded.
  useEffect(() => {
    if (!refLists.procedures.length) return;
    setProcRows((prev) => {
      let changed = false;
      const next = prev.map((row) => {
        const procedure = resolveOption(row.procedure, refLists.procedures);
        if (procedure === row.procedure) return row;
        changed = true;
        return { ...row, procedure };
      });
      return changed ? next : prev;
    });
  }, [refLists.procedures]);

  // Doctor Name has no preloaded reference list (systemusers is searched on demand), so its
  // placeholder is reconciled with a single targeted lookup instead.
  useEffect(() => {
    const doctorId = record._cpg_doctorname_value;
    if (!doctorId) return;
    let cancelled = false;
    SystemusersService.get(doctorId, { select: ['systemuserid', 'fullname'] }).then((res) => {
      if (cancelled || !res.success || !res.data.fullname) return;
      setForm((prev) => (prev.doctor && prev.doctor.id === doctorId && prev.doctor.label === doctorId ? { ...prev, doctor: { id: doctorId, label: res.data.fullname! } } : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [record]);

  // Read-only header display: Business Unit and "Audited by" also read broken "xxxname"
  // companions, so resolve them via a targeted fetch instead.
  const [businessUnitName, setBusinessUnitName] = useState<string | null>(null);
  const [auditorName, setAuditorName] = useState<string | null>(null);

  useEffect(() => {
    setBusinessUnitName(null);
    const buId = record._cpg_bu_value;
    if (!buId) return;
    let cancelled = false;
    BusinessunitsService.get(buId, { select: ['businessunitid', 'name'] }).then((res) => {
      if (!cancelled && res.success) setBusinessUnitName(res.data.name);
    });
    return () => {
      cancelled = true;
    };
  }, [record]);

  useEffect(() => {
    setAuditorName(null);
    const auditorId = record._cpg_auditorname_value;
    if (!auditorId) return;
    let cancelled = false;
    SystemusersService.get(auditorId, { select: ['systemuserid', 'fullname'] }).then((res) => {
      if (!cancelled && res.success && res.data.fullname) setAuditorName(res.data.fullname);
    });
    return () => {
      cancelled = true;
    };
  }, [record]);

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
  const tabHasErr = (prefix: string) => Object.keys(errors).some((k) => (prefix ? k.startsWith(prefix) : !k.includes(':') || k.startsWith('im:') || k.startsWith('ii:') || k.startsWith('ip:') || k.startsWith('ic:')));

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearErrors([key]);
  }

  function addLoRow() {
    setLoRows((prev) => [
      ...prev,
      { key: `new-${Date.now()}-${prev.length}`, isNew: true, type: LO_TYPE_CLV, status: 769380000, medicalAuditComment: '', physicianComment: '', clv: null, cmp: null },
    ]);
  }
  function removeLoRow(key: string) {
    setLoRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedLoIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateLoRow(key: string, patch: Partial<LoRow>) {
    dirtyRowKeys.current.add(key);
    setLoRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `lo:${key}:${field}`));
  }

  function addMedRow() {
    setMedRows((prev) => [...prev, newMedRow(`new-${Date.now()}-${prev.length}`)]);
    clearErrors(['medRows']);
  }
  function removeMedRow(key: string) {
    setMedRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedMedIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateMedRow(key: string, patch: Partial<MedRow>) {
    dirtyRowKeys.current.add(key);
    setMedRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `im:${key}:${field}`));
  }
  function setMedicationAppropriate(value: string) {
    setField('medicationAppropriate', value);
    // Choosing "No" opens Non-compliance details with one empty row ready to fill in.
    if (value === CHOICE_NO && !medLoading && !medRows.length) addMedRow();
  }

  function addInvRow() {
    setInvRows((prev) => [...prev, newInvRow(`new-${Date.now()}-${prev.length}`)]);
    clearErrors(['invRows']);
  }
  function removeInvRow(key: string) {
    setInvRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedInvIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateInvRow(key: string, patch: Partial<InvRow>) {
    dirtyRowKeys.current.add(key);
    setInvRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `ii:${key}:${field}`));
  }
  function setInvestigationAppropriate(value: string) {
    setField('investigationAppropriate', value);
    // Choosing "No" opens Non-compliance details with one empty row ready to fill in.
    if (value === CHOICE_NO && !invLoading && !invRows.length) addInvRow();
  }

  function addProcRow() {
    setProcRows((prev) => [...prev, newProcRow(`new-${Date.now()}-${prev.length}`)]);
    clearErrors(['procRows']);
  }
  function removeProcRow(key: string) {
    setProcRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedProcIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateProcRow(key: string, patch: Partial<ProcRow>) {
    dirtyRowKeys.current.add(key);
    setProcRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `ip:${key}:${field}`));
  }
  function setProcedureAppropriate(value: string) {
    setField('procedureAppropriate', value);
    // Choosing "No" opens Non-compliance details with one empty row ready to fill in.
    if (value === CHOICE_NO && !procLoading && !procRows.length) addProcRow();
  }

  // TTP/FUP Date to Call is fixed once the audit has been saved with one.
  const ttpDateLocked = !!record.cpg_ttpfupdatetocall;
  function setTtpSelection(next: Set<string>) {
    setTtpSel(next);
    if (ttpDateLocked) return;
    if (next.size > 0 && !form.ttpFupDateToCall) setField('ttpFupDateToCall', tomorrowIso());
    else if (next.size === 0 && form.ttpFupDateToCall) setField('ttpFupDateToCall', '');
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
    dirtyRowKeys.current.add(key);
    setFindingRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `cf:${key}:${field}`));
  }

  function addConsRow() {
    setConsRows((prev) => [...prev, newConsRow(`new-${Date.now()}-${prev.length}`)]);
    clearErrors(['consRows']);
  }
  function removeConsRow(key: string) {
    setConsRows((prev) => {
      const row = prev.find((r) => r.key === key);
      if (row && !row.isNew && row.id) setDeletedConsIds((ids) => [...ids, row.id!]);
      return prev.filter((r) => r.key !== key);
    });
  }
  function updateConsRow(key: string, patch: Partial<ConsRow>) {
    dirtyRowKeys.current.add(key);
    setConsRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `ic:${key}:${field}`));
  }
  function setConsultationAppropriate(value: string) {
    setField('consultationAppropriate', value);
    // Choosing "No" opens Non-compliance details with one empty row ready to fill in.
    if (value === CHOICE_NO && !consLoading && !consRows.length) addConsRow();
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
    dirtyRowKeys.current.add(key);
    setOveruseRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `ou:${key}:${field}`));
  }

  const genderLabel = record.cpg_gender != null ? Cpg_ksa_ermedicalauditnotescpg_gender[record.cpg_gender] : undefined;

  // Collects every failing field at once so they can all be highlighted; returns the message for
  // the first one (Audit Record fields first, then Lost Opportunities, then Overuses).
  function validate(): string | null {
    const next: Record<string, string> = {};
    if (!form.auditTeam) next.auditTeam = 'Audit Team is required';
    if (!form.doctor) next.doctor = 'Doctor Name is required';
    if (!form.specialty) next.specialty = 'Specialties is required';
    if (!form.medicationAppropriate) next.medicationAppropriate = 'Medication Appropriate is required';
    if (!form.investigationAppropriate) next.investigationAppropriate = 'Investigation Appropriate is required';
    if (!form.procedureAppropriate) next.procedureAppropriate = 'Procedure Appropriate is required';
    if (!form.consultationAppropriate) next.consultationAppropriate = 'Consultation Appropriate is required';
    for (const { key, label } of LENGTH_LIMITED_FIELDS) {
      const v = form[key] as string;
      if (v.length > MAX_TEXT_LEN) next[key] = `${label}: maximum allowed length is ${MAX_TEXT_LEN} characters (current: ${v.length})`;
    }
    if (form.medicationAppropriate === CHOICE_NO) {
      if (!medRows.length) next.medRows = 'Add at least one Inappropriate Medication when Medication Appropriate is No';
      for (const row of medRows) {
        if (!row.medicationName.trim()) next[`im:${row.key}:medicationName`] = 'Medication Name is required';
        else if (row.medicationName.length > MAX_MEDICATION_NAME_LEN) next[`im:${row.key}:medicationName`] = `Medication Name: maximum allowed length is ${MAX_MEDICATION_NAME_LEN} characters`;
        if (!row.justification.trim()) next[`im:${row.key}:justification`] = 'Justification is required';
      }
    }
    if (form.investigationAppropriate === CHOICE_NO) {
      if (!invRows.length) next.invRows = 'Add at least one Inappropriate Investigation when Investigation Appropriate is No';
      for (const row of invRows) {
        if (!row.category) next[`ii:${row.key}:category`] = 'CLV Category is required';
        if (!row.service) next[`ii:${row.key}:service`] = 'Service Name is required';
        if (!row.justification.trim()) next[`ii:${row.key}:justification`] = 'Justification is required';
      }
    }
    if (form.procedureAppropriate === CHOICE_NO) {
      if (!procRows.length) next.procRows = 'Add at least one Inappropriate Procedure when Procedure Appropriate is No';
      for (const row of procRows) {
        if (!row.procedure) next[`ip:${row.key}:procedure`] = 'Procedure Name is required';
        if (!row.justification.trim()) next[`ip:${row.key}:justification`] = 'Justification is required';
      }
    }
    if (form.consultationAppropriate === CHOICE_NO) {
      if (!consRows.length) next.consRows = 'Add at least one Inappropriate Consultation when Consultation Appropriate is No';
      for (const row of consRows) {
        if (!row.specialty) next[`ic:${row.key}:specialty`] = 'Consultation / Specialty is required';
        if (!row.justification.trim()) next[`ic:${row.key}:justification`] = 'Justification is required';
      }
    }
    if (ttpSel.size > 0 && !form.ttpFupDateToCall) next.ttpFupDateToCall = 'TTP/ FUP Date to Call is required when a TTP/FUP is selected';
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
    for (const row of loRows) {
      const field = row.type === LO_TYPE_CLV ? 'clv' : 'cmp';
      if (!row[field]) next[`lo:${row.key}:${field}`] = 'CLV / CMP is required for all Lost Opportunity rows';
    }
    for (const row of overuseRows) {
      if (row.overuse !== true) continue;
      if (!row.category) next[`ou:${row.key}:category`] = 'Overuse Category is required';
      if (!row.reason) next[`ou:${row.key}:reason`] = 'Overuse Reason is required';
      if (row.documentationGap === null) next[`ou:${row.key}:documentationGap`] = 'Documentation Gap is required';
      if (!row.auditorComment.trim()) next[`ou:${row.key}:auditorComment`] = 'Auditor Comment is required';
    }
    setErrors(next);
    const keys = Object.keys(next);
    if (!keys.length) return null;
    const first = keys.find((k) => !k.includes(':')) ?? keys.find((k) => k.startsWith('lo:')) ?? keys[0];
    setTab(first.startsWith('lo:') ? 'lo' : first.startsWith('ou:') ? 'overuse' : first.startsWith('cf:') ? 'finding' : 'audit');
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
      const body: Partial<Omit<Cpg_ksa_ermedicalauditnotesBase, 'cpg_ksa_ermedicalauditnoteid'>> = {
        cpg_auditteam: parseInt(form.auditTeam, 10) as never,
        cpg_medicationappropriate: parseInt(form.medicationAppropriate, 10) as never,
        cpg_investigationappropriate: parseInt(form.investigationAppropriate, 10) as never,
        cpg_procedureappropriate: parseInt(form.procedureAppropriate, 10) as never,
        cpg_consultationappropriate: parseInt(form.consultationAppropriate, 10) as never,
        cpg_indicationforer: form.indicationForEr ?? undefined,
        cpg_consultationrequest: form.consultationRequest ? (parseInt(form.consultationRequest, 10) as never) : undefined,
        cpg_eroutcome: form.erOutcome ? (parseInt(form.erOutcome, 10) as never) : undefined,
        cpg_damareason: form.damaReason ? (parseInt(form.damaReason, 10) as never) : undefined,
        cpg_followuprequests: form.followUpRequests ? (parseInt(form.followUpRequests, 10) as never) : undefined,
        cpg_finaldiagnosis: form.finalDiagnosis || undefined,
        cpg_nddiagnosis: form.ndDiagnosis || undefined,
        cpg_diagnosisvalue: form.diagnosisValue ?? undefined,
        cpg_comorbidities: form.comorbidities ?? undefined,
        cpg_dispositiondischargestatus: form.dispositionDischargeStatus ?? undefined,
        cpg_historyadequacy: form.historyAdequacy ? (parseInt(form.historyAdequacy, 10) as never) : undefined,
        cpg_chiefcomplaintadequacy: form.chiefComplaintAdequacy ? (parseInt(form.chiefComplaintAdequacy, 10) as never) : undefined,
        cpg_examinationadequacy: form.examinationAdequacy ? (parseInt(form.examinationAdequacy, 10) as never) : undefined,
        cpg_diagnosisadequacy: form.diagnosisAdequacy ? (parseInt(form.diagnosisAdequacy, 10) as never) : undefined,
        cpg_allergyadequacy: form.allergyAdequacy ? (parseInt(form.allergyAdequacy, 10) as never) : undefined,
        cpg_planofcareadequacy: form.planOfCareAdequacy ? (parseInt(form.planOfCareAdequacy, 10) as never) : undefined,
        cpg_dispositiondischargeadequacy: form.dispositionDischargeAdequacy ? (parseInt(form.dispositionDischargeAdequacy, 10) as never) : undefined,
        cpg_labfinding: form.labFinding || undefined,
        cpg_radfinding: form.radFinding || undefined,
        cpg_chiefcomplain: form.chiefComplain || undefined,
        cpg_riskfactor3: form.riskFactor3 || undefined,
        cpg_icd10diagnosisaccuracy: form.icd10DiagnosisAccuracy ?? undefined,
        cpg_chiefcomplain2: form.chiefComplain2 ?? undefined,
        cpg_treatmentplanplanofcare: form.treatmentPlan ?? undefined,
        cpg_allergy: form.allergy ?? undefined,
        cpg_clinicalexamination: form.clinicalExamination ?? undefined,
        cpg_history: form.history ?? undefined,
        cpg_servicesrequired: form.servicesRequired !== '' ? parseInt(form.servicesRequired, 10) : undefined,
        cpg_servicesrequested: form.servicesRequested !== '' ? parseInt(form.servicesRequested, 10) : undefined,
        cpg_servicesdone: form.servicesDone !== '' ? parseInt(form.servicesDone, 10) : undefined,
        cpg_recommendationforcomprehensiveness: form.recommendationForComprehensiveness || undefined,
        cpg_comprehensivenessdatetocall: form.comprehensivenessDateToCall || undefined,
        cpg_recommendationforclinicalvariance: form.recommendationForClinicalVariance || undefined,
        cpg_clinicalvariancedatetocall: form.clinicalVarianceDateToCall || undefined,
        cpg_recommendationforleakage: form.recommendationForLeakage || undefined,
        cpg_leakagedatetocall: form.leakageDateToCall || undefined,
        cpg_ttpfupdatetocall: form.ttpFupDateToCall || undefined,
        cpg_opportunity: form.opportunity ? (parseInt(form.opportunity, 10) as never) : undefined,
        cpg_calltoaction: form.callToAction ? (parseInt(form.callToAction, 10) as never) : undefined,
        cpg_auditnotes: form.auditNotes || undefined,
        cpg_aiaccuracy: form.aiAccuracy ? (parseInt(form.aiAccuracy, 10) as never) : undefined,
      };
      if (form.doctor) body['cpg_DoctorName@odata.bind'] = `/systemusers(${form.doctor.id})`;
      if (form.specialty) body['cpg_Specialties@odata.bind'] = `/crd04_specialtieses(${form.specialty.id})`;
      if (form.riskFactor1) body['cpg_Riskfactor1@odata.bind'] = `/cpg_riskfactors(${form.riskFactor1.id})`;
      if (form.riskFactor2) body['cpg_Riskfactor2@odata.bind'] = `/cpg_riskfactors(${form.riskFactor2.id})`;
      if (form.recommendationForTtpFup) body['cpg_RecommendationForTTPFUP@odata.bind'] = `/cpg_ttpfups(${form.recommendationForTtpFup.id})`;

      // Merged with defects recorded on earlier saves so re-editing never drops them. A detected
      // defect overrides whatever AI Accuracy the auditor picked.
      if (aiDefects.length) {
        body.cpg_aidefect = allAiDefects.join(', ');
        body.cpg_aiaccuracy = AI_INACCURATE as never;
      }

      const rid = record.cpg_ksa_ermedicalauditnoteid;
      const patchResult = await Cpg_ksa_ermedicalauditnotesService.update(rid, body);
      if (!patchResult.success) throw new Error(patchResult.error?.message ?? 'Save failed');

      // The child tables don't depend on each other, so they are saved in parallel rather than
      // one after another; each section still deletes before it creates/updates.
      await Promise.all([
        (async () => {
          await Promise.all(deletedLoIds.map((id) => Cpg_ksalostopportunitiesService.delete(id)));

          await Promise.all(
            loRows.map((row) => {
              const loBody: Record<string, unknown> = {
                cpg_type: row.type,
                cpg_status: row.status,
                cpg_medicalauditcomment: row.medicalAuditComment || null,
                cpg_physicianscomment: row.physicianComment || null,
              };
              if (row.type === LO_TYPE_CLV && row.clv) loBody['cpg_CLV@odata.bind'] = `/cpg_ksaclvs(${row.clv.id})`;
              if (row.type === LO_TYPE_CMP && row.cmp) loBody['cpg_CMP@odata.bind'] = `/cpg_cmpksas(${row.cmp.id})`;
              if (row.isNew) {
                loBody['cpg_PatientER@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                // KSA's required "name" field is oddly called cpg_newcolumn, not cpg_name.
                loBody.cpg_newcolumn = `${record.cpg_patientname} — Lost Opportunity`;
                loBody.statecode = 0;
                return Cpg_ksalostopportunitiesService.create(loBody as never);
              }
              if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
              return Cpg_ksalostopportunitiesService.update(row.id!, loBody as never);
            }),
          );
        })(),
        (async () => {
          await Promise.all(deletedOveruseIds.map((id) => Cpg_overusesService.delete(id)));

          // When a row's Overuse is No/unset, its detail fields are cleared server-side too, not
          // just disabled in the UI, so stale category/reason/comment can't linger from a prior "Yes".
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
                ouBody.cpg_name = `${record.cpg_patientname} — Overuse`;
                ouBody.statecode = 0;
                ouBody['cpg_PatientER_KSA@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                return Cpg_overusesService.create(ouBody as never);
              }
              if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
              return Cpg_overusesService.update(row.id!, ouBody as never);
            }),
          );
        })(),
        (async () => {
          // Inappropriate Medications only apply while Medication Appropriate is "No"; otherwise any
          // saved rows are removed so stale non-compliance details don't linger on the record.
          const keepMeds = form.medicationAppropriate === CHOICE_NO;
          const medIdsToDelete = keepMeds ? deletedMedIds : [...deletedMedIds, ...medRows.filter((r) => !r.isNew && r.id).map((r) => r.id!)];
          await Promise.all(medIdsToDelete.map((id) => Cpg_inappropriatemedicationsService.delete(id)));
          if (keepMeds) {
            const medResults = await Promise.all(
              medRows.map((row) => {
                const medBody: Record<string, unknown> = {
                  cpg_itemflagged: parseInt(ITEM_FLAGGED_MEDICATION, 10),
                  cpg_medicationname: row.medicationName.trim(),
                  cpg_justification: row.justification.trim(),
                };
                if (row.isNew) {
                  medBody.cpg_name = `${record.cpg_patientname} — Inappropriate Medication`;
                  medBody.statecode = 0;
                  medBody['cpg_PatientER_KSA@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                  return Cpg_inappropriatemedicationsService.create(medBody as never);
                }
                if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
                return Cpg_inappropriatemedicationsService.update(row.id!, medBody as never);
              }),
            );
            const medFail = medResults.find((r) => !r.success);
            if (medFail) throw new Error(medFail.error?.message ?? 'Saving Inappropriate Medications failed');
          }
        })(),
        (async () => {
          // Same rule for Inappropriate Investigations and Investigation Appropriate.
          const keepInvs = form.investigationAppropriate === CHOICE_NO;
          const invIdsToDelete = keepInvs ? deletedInvIds : [...deletedInvIds, ...invRows.filter((r) => !r.isNew && r.id).map((r) => r.id!)];
          await Promise.all(invIdsToDelete.map((id) => Cpg_inappropriateinvestigationsService.delete(id)));
          if (keepInvs) {
            const invResults = await Promise.all(
              invRows.map((row) => {
                const invBody: Record<string, unknown> = {
                  cpg_itemflagged: ITEM_FLAGGED_INVESTIGATION,
                  cpg_justification: row.justification.trim(),
                };
                if (row.service) invBody['cpg_KSAServiceName@odata.bind'] = `/cpg_ksaclvs(${row.service.id})`;
                if (row.isNew) {
                  invBody.cpg_name = `${record.cpg_patientname} — Inappropriate Investigation`;
                  invBody.statecode = 0;
                  invBody['cpg_PatientER_KSA@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                  return Cpg_inappropriateinvestigationsService.create(invBody as never);
                }
                if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
                return Cpg_inappropriateinvestigationsService.update(row.id!, invBody as never);
              }),
            );
            const invFail = invResults.find((r) => !r.success);
            if (invFail) throw new Error(invFail.error?.message ?? 'Saving Inappropriate Investigations failed');
          }
        })(),
        (async () => {
          // Same rule for Inappropriate Procedures and Procedure Appropriate.
          const keepProcs = form.procedureAppropriate === CHOICE_NO;
          const procIdsToDelete = keepProcs ? deletedProcIds : [...deletedProcIds, ...procRows.filter((r) => !r.isNew && r.id).map((r) => r.id!)];
          await Promise.all(procIdsToDelete.map((id) => Cpg_inappropriateproceduresService.delete(id)));
          if (keepProcs) {
            const procResults = await Promise.all(
              procRows.map((row) => {
                const procBody: Record<string, unknown> = {
                  cpg_itemflagged: ITEM_FLAGGED_PROCEDURE,
                  cpg_justification: row.justification.trim(),
                };
                if (row.procedure) procBody['cpg_Procedure@odata.bind'] = `/cpg_procedures(${row.procedure.id})`;
                if (row.isNew) {
                  procBody.cpg_name = `${record.cpg_patientname} — Inappropriate Procedure`;
                  procBody.statecode = 0;
                  procBody['cpg_PatientER_KSA@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                  return Cpg_inappropriateproceduresService.create(procBody as never);
                }
                if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
                return Cpg_inappropriateproceduresService.update(row.id!, procBody as never);
              }),
            );
            const procFail = procResults.find((r) => !r.success);
            if (procFail) throw new Error(procFail.error?.message ?? 'Saving Inappropriate Procedures failed');
          }
        })(),
        (async () => {
          // Same rule for Inappropriate Consultations and Consultation Appropriate.
          const keepCons = form.consultationAppropriate === CHOICE_NO;
          const consIdsToDelete = keepCons ? deletedConsIds : [...deletedConsIds, ...consRows.filter((r) => !r.isNew && r.id).map((r) => r.id!)];
          await Promise.all(consIdsToDelete.map((id) => Cpg_inappropriateconsultationsService.delete(id)));
          if (keepCons) {
            const consResults = await Promise.all(
              consRows.map((row) => {
                const consBody: Record<string, unknown> = {
                  cpg_itemflagged: ITEM_FLAGGED_CONSULTATION,
                  cpg_justification: row.justification.trim(),
                };
                if (row.specialty) consBody['cpg_ConsultationSpecialty@odata.bind'] = `/crd04_specialtieses(${row.specialty.id})`;
                if (row.isNew) {
                  consBody.cpg_name = `${record.cpg_patientname} — Inappropriate Consultation`;
                  consBody.statecode = 0;
                  consBody['cpg_PatientER_KSA@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                  return Cpg_inappropriateconsultationsService.create(consBody as never);
                }
                if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
                return Cpg_inappropriateconsultationsService.update(row.id!, consBody as never);
              }),
            );
            const consFail = consResults.find((r) => !r.success);
            if (consFail) throw new Error(consFail.error?.message ?? 'Saving Inappropriate Consultations failed');
          }
        })(),
        (async () => {
          // Comprehensive Recommendations: add/remove TTP/FUP and Risk Factor link rows to match the selections.
          const ttpRemoved = [...ttpLinks].filter(([id]) => !ttpSel.has(id));
          const riskRemoved = [...riskLinks].filter(([id]) => !riskSel.has(id));
          await Promise.all([
            ...ttpRemoved.map(([, linkId]) => Cpg_ttpfup_ksaermedicalauditsService.delete(linkId)),
            ...riskRemoved.map(([, linkId]) => Cpg_riskfactor_ksaermedicalauditsService.delete(linkId)),
          ]);
          const ttpAdded = [...ttpSel].filter((id) => !ttpLinks.has(id));
          const riskAdded = [...riskSel].filter((id) => !riskLinks.has(id));
          const ttpCreates = await Promise.all(
            ttpAdded.map((id) =>
              Cpg_ttpfup_ksaermedicalauditsService.create({
                cpg_name: `${record.cpg_patientname} — ${refLists.ttpFups.find((o) => o.id === id)?.label ?? 'TTP/FUP'}`,
                statecode: 0,
                'cpg_TTPFUP@odata.bind': `/cpg_ttpfups(${id})`,
                'cpg_KSA_ERMedicalAuditNote@odata.bind': `/cpg_ksa_ermedicalauditnotes(${rid})`,
              } as never),
            ),
          );
          const riskCreates = await Promise.all(
            riskAdded.map((id) =>
              Cpg_riskfactor_ksaermedicalauditsService.create({
                cpg_name: `${record.cpg_patientname} — ${refLists.riskFactors.find((o) => o.id === id)?.label ?? 'Risk Factor'}`,
                statecode: 0,
                'cpg_RiskFactor@odata.bind': `/cpg_riskfactors(${id})`,
                'cpg_KSA_ERMedicalAuditNote@odata.bind': `/cpg_ksa_ermedicalauditnotes(${rid})`,
              } as never),
            ),
          );
          // Track what was saved so a retry after a partial failure doesn't create duplicates.
          const nextTtpLinks = new Map([...ttpLinks].filter(([id]) => ttpSel.has(id)));
          ttpCreates.forEach((r, i) => { if (r.success) nextTtpLinks.set(ttpAdded[i], r.data.cpg_ttpfup_ksaermedicalauditid); });
          setTtpLinks(nextTtpLinks);
          const nextRiskLinks = new Map([...riskLinks].filter(([id]) => riskSel.has(id)));
          riskCreates.forEach((r, i) => { if (r.success) nextRiskLinks.set(riskAdded[i], r.data.cpg_riskfactor_ksaermedicalauditid); });
          setRiskLinks(nextRiskLinks);
          const createFail = [...ttpCreates, ...riskCreates].find((r) => !r.success);
          if (createFail) throw new Error(createFail.error?.message ?? 'Saving recommendations failed');
        })(),
        (async () => {
          // Clinical Findings Requiring Correction.
          await Promise.all(deletedFindingIds.map((id) => Cpg_clinicalfindingsService.delete(id)));
          setDeletedFindingIds([]);
          const findingResults = await Promise.all(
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
                cfBody.cpg_name = `${record.cpg_patientname} — Clinical Finding`;
                cfBody.statecode = 0;
                cfBody['cpg_KSA_ERMedicalAuditNote@odata.bind'] = `/cpg_ksa_ermedicalauditnotes(${rid})`;
                return Cpg_clinicalfindingsService.create(cfBody as never);
              }
              if (!dirtyRowKeys.current.has(row.key)) return Promise.resolve(UNCHANGED);
              return Cpg_clinicalfindingsService.update(row.id!, cfBody as never);
            }),
          );
          const findingFail = findingResults.find((r) => !r.success);
          if (findingFail) throw new Error(findingFail.error?.message ?? 'Saving Clinical Findings failed');
        })(),
      ]);

      const fresh = await Cpg_ksa_ermedicalauditnotesService.get(rid);
      toast('Saved', 'Audit saved successfully.', 'success');
      onSaved(fresh.success ? fresh.data : { ...record, ...patchResult.data });
    } catch (err) {
      toast('Save failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate() {
    const ok = await askConfirm({
      title: 'Deactivate this record?',
      message: 'The record will be marked inactive and removed from the list.',
      confirmLabel: 'Deactivate',
      tone: 'danger',
    });
    if (!ok) return;
    setDeactivating(true);
    try {
      const rid = record.cpg_ksa_ermedicalauditnoteid;
      const result = await Cpg_ksa_ermedicalauditnotesService.update(rid, { statecode: 1, statuscode: 2 });
      if (!result.success) throw new Error(result.error?.message ?? 'Deactivation failed');
      toast('Deactivated', 'Record deactivated successfully.', 'success');
      onDeactivated(rid);
    } catch (err) {
      toast('Deactivation failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setDeactivating(false);
    }
  }

  const businessUnit = businessUnitName || '–';
  const diagnosisText = useMemo(() => deduplicateDiagnosis(record.cpg_diagnosis), [record.cpg_diagnosis]);

  return (
    <div className="oa-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {confirmDialog}
      <div className="oa-modal">
        <div className="oa-mhd">
          <div>
            <div className="oa-mht">{isAudited ? 'Edit ER Audit' : 'New ER Audit'}</div>
            <div className="oa-mhs">
              {isAudited ? (
                <>Audited by: {auditorName || '–'}{record.cpg_auditdate ? ` on ${formatDate(record.cpg_auditdate)}` : ''}</>
              ) : (
                '–'
              )}
            </div>
          </div>
          <button className="oa-mcl" onClick={onClose}>✕</button>
        </div>

        <div className="oa-vbar">
          <div><div className="oa-vbl">Patient</div><div className="oa-vbv">{record.cpg_patientname || '–'}</div></div>
          <div><div className="oa-vbl">File Number</div><div className="oa-vbv mo">{record.cpg_filenumberpatientid || '–'}</div></div>
          <div><div className="oa-vbl">Mobile</div><div className="oa-vbv">{record.cpg_mobilenumber || '–'}</div></div>
          <div><div className="oa-vbl">Doctor (Dot Care)</div><div className="oa-vbv">{record.cpg_doctornamedotcare || '–'}</div></div>
          <div><div className="oa-vbl">Specialty (Dot Care)</div><div className="oa-vbv">{record.cpg_specialtydotcare || '–'}</div></div>
          <div><div className="oa-vbl">Age / Gender</div><div className="oa-vbv">{record.cpg_age != null ? `${record.cpg_age} yrs` : '–'} / {genderLabel || '–'}</div></div>
          <div><div className="oa-vbl">Examination Date</div><div className="oa-vbv mo">{formatClockDate(record.cpg_date)}</div></div>
          <div><div className="oa-vbl">Account</div><div className="oa-vbv">{record.cpg_accounts || '–'}</div></div>
          <div><div className="oa-vbl">Sub-Account</div><div className="oa-vbv">{record.cpg_subaccounts || '–'}</div></div>
          <div><div className="oa-vbl">Payment Type</div><div className="oa-vbv">{record.cpg_paymenttype || '–'}</div></div>
          <div><div className="oa-vbl">Business Unit</div><div className="oa-vbv">{businessUnit}</div></div>
          <div><div className="oa-vbl">Episode Key</div><div className="oa-vbv mo">{record.cpg_episodekey || '–'}</div></div>
          <div style={{ gridColumn: 'span 2' }}><div className="oa-vbl">Diagnosis</div><div className="oa-vbv" style={{ fontSize: 11, lineHeight: 1.5, fontWeight: 500 }}>{diagnosisText}</div></div>
        </div>

        <div className="oa-mts">
          <button className={`oa-mt${tab === 'audit' ? ' active' : ''}${tabHasErr('') ? ' has-err' : ''}`} onClick={() => setTab('audit')}>Audit Record</button>
          <button className={`oa-mt${tab === 'lo' ? ' active' : ''}${tabHasErr('lo:') ? ' has-err' : ''}`} onClick={() => setTab('lo')}>
            Lost Opportunities <span className="oa-tc">{loRows.length}</span>
          </button>
          <button className={`oa-mt${tab === 'overuse' ? ' active' : ''}${tabHasErr('ou:') ? ' has-err' : ''}`} onClick={() => setTab('overuse')}>
            Overuses <span className="oa-tc">{overuseRows.length}</span>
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
                  <button type="button" className={`oa-yn-btn${form.auditTeam === '769380000' ? ' on' : ''}`} disabled={auditTeamLocked} onClick={() => setField('auditTeam', '769380000')}>
                    Risk Management
                  </button>
                  <button type="button" className={`oa-yn-btn${form.auditTeam === '769380001' ? ' on' : ''}`} disabled={auditTeamLocked} onClick={() => setField('auditTeam', '769380001')}>
                    Medical Audit
                  </button>
                </div>
                {errors.auditTeam && <div className="oa-fc-err">{errors.auditTeam}</div>}
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Doctor Information</div>
                <div className="oa-fg3">
                  <div className={`oa-fg${inv('doctor')}`}>
                    <label className="oa-fl">Doctor Name <span className="req">* Required</span></label>
                    <SearchableSelect value={form.doctor} onChange={(v) => setField('doctor', v)} search={searchDoctors} placeholder="Search doctor…" />
                    {errors.doctor && <div className="oa-fc-err">{errors.doctor}</div>}
                  </div>
                  <div className={`oa-fg${inv('specialty')}`}>
                    <label className="oa-fl">Specialties <span className="req">* Required</span></label>
                    <SearchableSelect
                      value={form.specialty}
                      onChange={(v) => setField('specialty', v)}
                      placeholder="Search specialty…"
                      search={(q) => (q ? refLists.specialties.filter((s) => s.label.toLowerCase().includes(q.toLowerCase())) : refLists.specialties).slice(0, 40)}
                    />
                    {errors.specialty && <div className="oa-fc-err">{errors.specialty}</div>}
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">CPG Compliance</div>
                <div className="oa-fg2">
                  <div className={`oa-fg${inv('medicationAppropriate')}`}>
                    <label className="oa-fl">Medication Appropriate <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.medicationAppropriate} onChange={(e) => setMedicationAppropriate(e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_medicationappropriate).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.medicationAppropriate && <div className="oa-fc-err">{errors.medicationAppropriate}</div>}
                  </div>
                  <div className={`oa-fg${inv('investigationAppropriate')}`}>
                    <label className="oa-fl">Investigation Appropriate <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.investigationAppropriate} onChange={(e) => setInvestigationAppropriate(e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_investigationappropriate).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.investigationAppropriate && <div className="oa-fc-err">{errors.investigationAppropriate}</div>}
                  </div>
                  <div className={`oa-fg${inv('procedureAppropriate')}`}>
                    <label className="oa-fl">Procedure Appropriate <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.procedureAppropriate} onChange={(e) => setProcedureAppropriate(e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_procedureappropriate).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.procedureAppropriate && <div className="oa-fc-err">{errors.procedureAppropriate}</div>}
                  </div>
                  <div className={`oa-fg${inv('consultationAppropriate')}`}>
                    <label className="oa-fl">Consultation Appropriate <span className="req">* Required</span></label>
                    <select className="oa-fc" value={form.consultationAppropriate} onChange={(e) => setConsultationAppropriate(e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_consultationappropriate).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {errors.consultationAppropriate && <div className="oa-fc-err">{errors.consultationAppropriate}</div>}
                  </div>
                </div>

                {(form.medicationAppropriate === CHOICE_NO || form.investigationAppropriate === CHOICE_NO || form.procedureAppropriate === CHOICE_NO || form.consultationAppropriate === CHOICE_NO) && (
                  <div className="oa-nc">
                    <div className="oa-fst">Non-compliance details</div>
                    {form.medicationAppropriate === CHOICE_NO && (
                    <div className={`oa-nc-block${inv('medRows')}`}>
                      <div className="oa-nc-title">
                        Inappropriate Medications <span className="oa-tc">{medRows.length}</span>
                      </div>
                      <div className="oa-sg-wrap">
                        <table className="oa-sg">
                          <thead>
                            <tr>
                              <th>Item Flagged</th>
                              <th>Medication Name <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th>Justification <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th className="oa-sg-act">
                                <button type="button" className="oa-th-add" title="Add Inappropriate Medication" aria-label="Add Inappropriate Medication" onClick={addMedRow} disabled={medLoading}>
                                  <span className="ic">+</span> Add
                                </button>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {medLoading ? (
                              <tr><td colSpan={4} className="oa-sg-empty"><Loader label="Loading inappropriate medications…" /></td></tr>
                            ) : medRows.length === 0 ? (
                              <tr><td colSpan={4} className="oa-sg-empty">No inappropriate medications yet. Click <b>+ Add</b> to record one.</td></tr>
                            ) : (
                              medRows.map((row) => (
                                <tr key={row.key}>
                                  <td style={{ minWidth: 190 }}>
                                    <input className="oa-fc" readOnly tabIndex={-1} value={ITEM_FLAGGED_MEDICATION_LABEL} style={{ background: 'var(--canvas)', cursor: 'default' }} />
                                  </td>
                                  <td className={inv(`im:${row.key}:medicationName`)} style={{ minWidth: 200 }}>
                                    <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_MEDICATION_NAME_LEN} value={row.medicationName} onChange={(e) => updateMedRow(row.key, { medicationName: e.target.value })} />
                                  </td>
                                  <td className={inv(`im:${row.key}:justification`)} style={{ minWidth: 220 }}>
                                    <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.justification} onChange={(e) => updateMedRow(row.key, { justification: e.target.value })} />
                                  </td>
                                  <td className="oa-sg-act">
                                    <button className="oa-dr" title="Remove" onClick={() => removeMedRow(row.key)}>✕</button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      {errors.medRows && <div className="oa-fc-err">{errors.medRows}</div>}
                    </div>
                    )}

                    {form.investigationAppropriate === CHOICE_NO && (
                    <div className={`oa-nc-block${inv('invRows')}`}>
                      <div className="oa-nc-title">
                        Inappropriate Investigations <span className="oa-tc">{invRows.length}</span>
                      </div>
                      <div className="oa-sg-wrap">
                        <table className="oa-sg">
                          <thead>
                            <tr>
                              <th>Item Flagged</th>
                              <th>CLV Category <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th>Service Name <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th>Justification <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th className="oa-sg-act">
                                <button type="button" className="oa-th-add" title="Add Inappropriate Investigation" aria-label="Add Inappropriate Investigation" onClick={addInvRow} disabled={invLoading}>
                                  <span className="ic">+</span> Add
                                </button>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {invLoading ? (
                              <tr><td colSpan={5} className="oa-sg-empty"><Loader label="Loading inappropriate investigations…" /></td></tr>
                            ) : invRows.length === 0 ? (
                              <tr><td colSpan={5} className="oa-sg-empty">No inappropriate investigations yet. Click <b>+ Add</b> to record one.</td></tr>
                            ) : (
                              invRows.map((row) => (
                                <tr key={row.key}>
                                  <td style={{ minWidth: 190 }}>
                                    <input className="oa-fc" readOnly tabIndex={-1} value={ITEM_FLAGGED_INVESTIGATION_LABEL} style={{ background: 'var(--canvas)', cursor: 'default' }} />
                                  </td>
                                  <td className={inv(`ii:${row.key}:category`)} style={{ minWidth: 120 }}>
                                    <select
                                      className="oa-fc"
                                      value={row.category}
                                      onChange={(e) => {
                                        const category = e.target.value;
                                        // A service from the other category no longer fits, so clear it.
                                        const keep = row.service && String(refLists.ksaClvs.find((o) => o.id === row.service!.id)?.category ?? '') === category;
                                        updateInvRow(row.key, keep ? { category } : { category, service: null });
                                      }}
                                    >
                                      <option value="">-- Select --</option>
                                      {enumToOptions(Cpg_ksaclvscpg_clvcategory).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </select>
                                  </td>
                                  <td className={inv(`ii:${row.key}:service`)} style={{ minWidth: 220 }}>
                                    <SearchableSelect
                                      value={row.service}
                                      onChange={(v) => updateInvRow(row.key, { service: v })}
                                      disabled={!row.category}
                                      placeholder={row.category ? `Search ${Cpg_ksaclvscpg_clvcategory[Number(row.category) as keyof typeof Cpg_ksaclvscpg_clvcategory]} service…` : 'Select CLV Category first'}
                                      search={(q) => {
                                        const inCategory = refLists.ksaClvs.filter((o) => String(o.category ?? '') === row.category);
                                        return (q ? inCategory.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : inCategory).slice(0, 40);
                                      }}
                                    />
                                  </td>
                                  <td className={inv(`ii:${row.key}:justification`)} style={{ minWidth: 220 }}>
                                    <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.justification} onChange={(e) => updateInvRow(row.key, { justification: e.target.value })} />
                                  </td>
                                  <td className="oa-sg-act">
                                    <button className="oa-dr" title="Remove" onClick={() => removeInvRow(row.key)}>✕</button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      {errors.invRows && <div className="oa-fc-err">{errors.invRows}</div>}
                    </div>
                    )}

                    {form.procedureAppropriate === CHOICE_NO && (
                    <div className={`oa-nc-block${inv('procRows')}`}>
                      <div className="oa-nc-title">
                        Inappropriate Procedures <span className="oa-tc">{procRows.length}</span>
                      </div>
                      <div className="oa-sg-wrap">
                        <table className="oa-sg">
                          <thead>
                            <tr>
                              <th>Item Flagged</th>
                              <th>Procedure Name <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th>Justification <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th className="oa-sg-act">
                                <button type="button" className="oa-th-add" title="Add Inappropriate Procedure" aria-label="Add Inappropriate Procedure" onClick={addProcRow} disabled={procLoading}>
                                  <span className="ic">+</span> Add
                                </button>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {procLoading ? (
                              <tr><td colSpan={4} className="oa-sg-empty"><Loader label="Loading inappropriate procedures…" /></td></tr>
                            ) : procRows.length === 0 ? (
                              <tr><td colSpan={4} className="oa-sg-empty">No inappropriate procedures yet. Click <b>+ Add</b> to record one.</td></tr>
                            ) : (
                              procRows.map((row) => (
                                <tr key={row.key}>
                                  <td style={{ minWidth: 190 }}>
                                    <input className="oa-fc" readOnly tabIndex={-1} value={ITEM_FLAGGED_PROCEDURE_LABEL} style={{ background: 'var(--canvas)', cursor: 'default' }} />
                                  </td>
                                  <td className={inv(`ip:${row.key}:procedure`)} style={{ minWidth: 220 }}>
                                    <SearchableSelect
                                      value={row.procedure}
                                      onChange={(v) => updateProcRow(row.key, { procedure: v })}
                                      placeholder="Search procedure…"
                                      search={(q) => (q ? refLists.procedures.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : refLists.procedures).slice(0, 40)}
                                    />
                                  </td>
                                  <td className={inv(`ip:${row.key}:justification`)} style={{ minWidth: 220 }}>
                                    <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.justification} onChange={(e) => updateProcRow(row.key, { justification: e.target.value })} />
                                  </td>
                                  <td className="oa-sg-act">
                                    <button className="oa-dr" title="Remove" onClick={() => removeProcRow(row.key)}>✕</button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      {errors.procRows && <div className="oa-fc-err">{errors.procRows}</div>}
                    </div>
                    )}

                    {form.consultationAppropriate === CHOICE_NO && (
                    <div className={`oa-nc-block${inv('consRows')}`}>
                      <div className="oa-nc-title">
                        Inappropriate Consultations <span className="oa-tc">{consRows.length}</span>
                      </div>
                      <div className="oa-sg-wrap">
                        <table className="oa-sg">
                          <thead>
                            <tr>
                              <th>Item Flagged</th>
                              <th>Consultation / Specialty <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th>Justification <span style={{ color: 'var(--danger)' }}>*</span></th>
                              <th className="oa-sg-act">
                                <button type="button" className="oa-th-add" title="Add Inappropriate Consultation" aria-label="Add Inappropriate Consultation" onClick={addConsRow} disabled={consLoading}>
                                  <span className="ic">+</span> Add
                                </button>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {consLoading ? (
                              <tr><td colSpan={4} className="oa-sg-empty"><Loader label="Loading inappropriate consultations…" /></td></tr>
                            ) : consRows.length === 0 ? (
                              <tr><td colSpan={4} className="oa-sg-empty">No inappropriate consultations yet. Click <b>+ Add</b> to record one.</td></tr>
                            ) : (
                              consRows.map((row) => (
                                <tr key={row.key}>
                                  <td style={{ minWidth: 190 }}>
                                    <input className="oa-fc" readOnly tabIndex={-1} value={ITEM_FLAGGED_CONSULTATION_LABEL} style={{ background: 'var(--canvas)', cursor: 'default' }} />
                                  </td>
                                  <td className={inv(`ic:${row.key}:specialty`)} style={{ minWidth: 220 }}>
                                    <SearchableSelect
                                      value={row.specialty}
                                      onChange={(v) => updateConsRow(row.key, { specialty: v })}
                                      placeholder="Search specialty…"
                                      search={(q) => {
                                        const t = q.toLowerCase();
                                        return (t ? refLists.specialties.filter((o) => o.label.toLowerCase().includes(t) || (o.sublabel ?? '').toLowerCase().includes(t)) : refLists.specialties).slice(0, 40);
                                      }}
                                    />
                                  </td>
                                  <td className={inv(`ic:${row.key}:justification`)} style={{ minWidth: 220 }}>
                                    <textarea className="oa-fc oa-fc-grow" rows={1} maxLength={MAX_TEXT_LEN} value={row.justification} onChange={(e) => updateConsRow(row.key, { justification: e.target.value })} />
                                  </td>
                                  <td className="oa-sg-act">
                                    <button className="oa-dr" title="Remove" onClick={() => removeConsRow(row.key)}>✕</button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      {errors.consRows && <div className="oa-fc-err">{errors.consRows}</div>}
                    </div>
                    )}
                  </div>
                )}
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Documentation</div>
                <div className="oa-fg" style={{ marginBottom: 12 }}>
                  <label className="oa-fl">Clinical Notes</label>
                  <div className={`oa-ai-val tall${form.clinicalNotes ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Clinical Notes">{form.clinicalNotes || 'No clinical notes'}</div>
                </div>
                <div className="oa-sg-wrap">
                  <table className="oa-sg oa-doc">
                    <thead>
                      <tr>
                        <th>Element</th>
                        <th>AI</th>
                        <th>Documented</th>
                        <th>Adequacy</th>
                      </tr>
                    </thead>
                    <tbody>
                    <tr>
                      <td className="oa-doc-el">History</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_historyai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="History AI">{record.cpg_historyai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: History" value={ynValue(form.history)} onChange={(e) => setField('history', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="History Adequacy" value={form.historyAdequacy} onChange={(e) => setField('historyAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_historyadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td className="oa-doc-el">Chief Complaint</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_chiefcomplaintai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Chief Complaint AI">{record.cpg_chiefcomplaintai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: Chief Complaint" value={ynValue(form.chiefComplain2)} onChange={(e) => setField('chiefComplain2', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Chief Complaint Adequacy" value={form.chiefComplaintAdequacy} onChange={(e) => setField('chiefComplaintAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_chiefcomplaintadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td className="oa-doc-el">Clinical Examination</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_clinicalexaminationai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Clinical Examination AI">{record.cpg_clinicalexaminationai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: Clinical Examination" value={ynValue(form.clinicalExamination)} onChange={(e) => setField('clinicalExamination', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Examination Adequacy" value={form.examinationAdequacy} onChange={(e) => setField('examinationAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_examinationadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td className="oa-doc-el">Diagnosis</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_diagnosisai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Diagnosis AI">{record.cpg_diagnosisai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: Diagnosis" value={ynValue(form.diagnosisValue)} onChange={(e) => setField('diagnosisValue', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Diagnosis Adequacy" value={form.diagnosisAdequacy} onChange={(e) => setField('diagnosisAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_diagnosisadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td className="oa-doc-el">Allergy</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_allergyai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Allergy AI">{record.cpg_allergyai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: Allergy" value={ynValue(form.allergy)} onChange={(e) => setField('allergy', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Allergy Adequacy" value={form.allergyAdequacy} onChange={(e) => setField('allergyAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_allergyadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td className="oa-doc-el">Treatment Plan (Plan of Care)</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_treatmentplanai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Treatment Plan AI">{record.cpg_treatmentplanai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: Treatment Plan (Plan of Care)" value={ynValue(form.treatmentPlan)} onChange={(e) => setField('treatmentPlan', parseYn(e.target.value))}>
                            <option value="">-- Select --</option>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Plan of Care Adequacy" value={form.planOfCareAdequacy} onChange={(e) => setField('planOfCareAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_planofcareadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    <tr>
                      <td className="oa-doc-el">Disposition / Discharge Status</td>
                      <td className="oa-doc-ai">
                        <div className={`oa-ai-val${record.cpg_dispositiondischargeai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Disposition / Discharge AI">{record.cpg_dispositiondischargeai || 'No AI output'}</div>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Documented: Disposition / Discharge Status" value={ynValue(form.dispositionDischargeStatus)} onChange={(e) => setField('dispositionDischargeStatus', parseYn(e.target.value))}>
                            {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                      </td>
                      <td>
                        <select className="oa-fc" aria-label="Disposition / Discharge Adequacy" value={form.dispositionDischargeAdequacy} onChange={(e) => setField('dispositionDischargeAdequacy', e.target.value)}>
                          {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_dispositiondischargeadequacy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                    </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Diagnosis</div>
                <div className="oa-fg3">
                  <div className="oa-fg">
                    <label className="oa-fl">Final Diagnosis AI</label>
                    <div className={`oa-ai-val${record.cpg_finaldiagnosisai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="Final Diagnosis AI">{record.cpg_finaldiagnosisai || 'No AI output'}</div>
                  </div>
                  <div className={`oa-fg${inv('finalDiagnosis')}`}>
                    <label className="oa-fl">Final Diagnosis</label>
                    <textarea className="oa-fc" value={form.finalDiagnosis} onChange={(e) => setField('finalDiagnosis', e.target.value)} />
                    {errors.finalDiagnosis && <div className="oa-fc-err">{errors.finalDiagnosis}</div>}
                  </div>
                  <div className={`oa-fg${inv('chiefComplain')}`}>
                    <label className="oa-fl">Chief Complain</label>
                    <textarea className="oa-fc" value={form.chiefComplain} onChange={(e) => setField('chiefComplain', e.target.value)} />
                    {errors.chiefComplain && <div className="oa-fc-err">{errors.chiefComplain}</div>}
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">ICD-10 Accuracy AI</label>
                    <div className={`oa-ai-val${record.cpg_icd10accuracyai ? '' : ' empty'}`} role="textbox" aria-readonly="true" aria-label="ICD-10 Accuracy AI">{record.cpg_icd10accuracyai || 'No AI output'}</div>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">ICD-10 Diagnosis Accuracy</label>
                    <select className="oa-fc" value={ynValue(form.icd10DiagnosisAccuracy)} onChange={(e) => setField('icd10DiagnosisAccuracy', parseYn(e.target.value))}>
                      <option value="">-- Select --</option>
                      {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">AI Accuracy</label>
                    <select className="oa-fc" value={aiDefects.length ? String(AI_INACCURATE) : form.aiAccuracy} disabled={aiDefects.length > 0} title={aiDefects.length ? 'Set to Inaccurate because an AI value was changed' : undefined} onChange={(e) => setField('aiAccuracy', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_aiaccuracy).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {allAiDefects.length > 0 && <div className="oa-ai-note">AI defects: {allAiDefects.join(', ')}</div>}
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Additional Info</div>
                <div className="oa-fg3">
                  <div className="oa-fg">
                    <label className="oa-fl">Opportunity</label>
                    <select className="oa-fc" value={form.opportunity} onChange={(e) => setField('opportunity', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_opportunity).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Call to Action</label>
                    <select className="oa-fc" value={form.callToAction} onChange={(e) => setField('callToAction', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_ksa_ermedicalauditnotescpg_calltoaction).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className={`oa-fg${inv('auditNotes')}`}>
                    <label className="oa-fl">Audit Notes</label>
                    <textarea className="oa-fc" rows={3} value={form.auditNotes} onChange={(e) => setField('auditNotes', e.target.value)} />
                    {errors.auditNotes && <div className="oa-fc-err">{errors.auditNotes}</div>}
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Comprehensive Recommendations</div>
                <div className="oa-fg3">
                  <div className="oa-fg">
                    <label className="oa-fl">Recommendation for TTP/FUP <span className="oa-fl-hint">(select multiple)</span></label>
                    <MultiCheckFilter
                      options={refLists.ttpFups.map((o) => ({ value: o.id, label: o.label }))}
                      selected={ttpSel}
                      onChange={setTtpSelection}
                      disabled={ttpLoading}
                      loading={refLists.loading}
                      placeholder={ttpLoading ? 'Loading…' : 'Select TTP/FUP...'}
                    />
                    {ttpSel.size > 0 && (
                      <div className="oa-chips">
                        {[...ttpSel].map((id) => (
                          <span key={id} className="oa-chip">
                            {refLists.ttpFups.find((o) => o.id === id)?.label ?? 'Loading…'}
                            <button type="button" title="Remove" aria-label="Remove" onClick={() => { const next = new Set(ttpSel); next.delete(id); setTtpSelection(next); }}>✕</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className={`oa-fg${inv('ttpFupDateToCall')}`}>
                    <label className="oa-fl">TTP/ FUP Date to Call{ttpSel.size > 0 && !ttpDateLocked && <span style={{ color: 'var(--danger)' }}> *</span>}</label>
                    <input
                      type="date"
                      className="oa-fc"
                      value={form.ttpFupDateToCall}
                      onChange={(e) => setField('ttpFupDateToCall', e.target.value)}
                      readOnly={ttpDateLocked}
                      disabled={!ttpDateLocked && ttpSel.size === 0}
                      title={ttpDateLocked ? 'Locked after the audit was saved' : ttpSel.size === 0 ? 'Select a TTP/FUP first' : undefined}
                      style={ttpDateLocked ? { background: 'var(--canvas)', cursor: 'default' } : undefined}
                    />
                    {errors.ttpFupDateToCall && <div className="oa-fc-err">{errors.ttpFupDateToCall}</div>}
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Risk Factors <span className="oa-fl-hint">(select multiple)</span></label>
                    <MultiCheckFilter
                      options={refLists.riskFactors.map((o) => ({ value: o.id, label: o.label }))}
                      selected={riskSel}
                      onChange={setRiskSel}
                      disabled={riskLoading}
                      loading={refLists.loading}
                      placeholder={riskLoading ? 'Loading…' : 'Select Risk Factors...'}
                    />
                    {riskSel.size > 0 && (
                      <div className="oa-chips">
                        {[...riskSel].map((id) => (
                          <span key={id} className="oa-chip">
                            {refLists.riskFactors.find((o) => o.id === id)?.label ?? 'Loading…'}
                            <button type="button" title="Remove" aria-label="Remove" onClick={() => { const next = new Set(riskSel); next.delete(id); setRiskSel(next); }}>✕</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'lo' && (
            <div className="oa-tp active">
              {loLoading ? (
                <div className="oa-empty-grid"><Loader label="Loading lost opportunities…" /></div>
              ) : loRows.length === 0 ? (
                <div className="oa-empty-grid">No lost opportunities linked to this record.</div>
              ) : (
                <div className="oa-sg-wrap">
                  <table className="oa-sg">
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>CLV / CMP <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Status</th>
                        <th>Medical Audit Comment</th>
                        <th>Physician Comment</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {loRows.map((row) => {
                        const isCLV = row.type === LO_TYPE_CLV;
                        return (
                          <tr key={row.key}>
                            <td style={{ minWidth: 90 }}>
                              <select
                                className="oa-fc"
                                value={row.type}
                                onChange={(e) => updateLoRow(row.key, { type: parseInt(e.target.value, 10), clv: null, cmp: null })}
                              >
                                <option value={LO_TYPE_CLV}>CLV</option>
                                <option value={LO_TYPE_CMP}>CMP</option>
                              </select>
                            </td>
                            <td className={inv(`lo:${row.key}:${isCLV ? 'clv' : 'cmp'}`)} style={{ minWidth: 200 }}>
                              {isCLV ? (
                                <SearchableSelect
                                  value={row.clv}
                                  onChange={(v) => updateLoRow(row.key, { clv: v })}
                                  placeholder="Search CLV…"
                                  search={(q) => (q ? refLists.ksaClvs.filter((s) => s.label.toLowerCase().includes(q.toLowerCase())) : refLists.ksaClvs).slice(0, 40)}
                                />
                              ) : (
                                <SearchableSelect
                                  value={row.cmp}
                                  onChange={(v) => updateLoRow(row.key, { cmp: v })}
                                  placeholder="Search CMP…"
                                  search={(q) => (q ? refLists.ksaCmps.filter((s) => s.label.toLowerCase().includes(q.toLowerCase())) : refLists.ksaCmps).slice(0, 40)}
                                />
                              )}
                            </td>
                            <td style={{ minWidth: 110 }}>
                              <select className="oa-fc" value={row.status} onChange={(e) => updateLoRow(row.key, { status: parseInt(e.target.value, 10) })}>
                                {Object.entries(LO_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                              </select>
                            </td>
                            <td style={{ minWidth: 160 }}>
                              <textarea className="oa-fc" maxLength={MAX_TEXT_LEN} value={row.medicalAuditComment} onChange={(e) => updateLoRow(row.key, { medicalAuditComment: e.target.value })} />
                            </td>
                            <td style={{ minWidth: 160 }}>
                              <textarea className="oa-fc" maxLength={MAX_TEXT_LEN} value={row.physicianComment} onChange={(e) => updateLoRow(row.key, { physicianComment: e.target.value })} />
                            </td>
                            <td>
                              <button className="oa-dr" title="Remove" onClick={() => removeLoRow(row.key)}>✕</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <button className="oa-arb" onClick={addLoRow}>+ Add Lost Opportunity</button>
            </div>
          )}

          {tab === 'overuse' && (
            <div className="oa-tp active">
              {overuseLoading ? (
                <div className="oa-empty-grid"><Loader label="Loading overuses…" /></div>
              ) : overuseRows.length === 0 ? (
                <div className="oa-empty-grid">No overuse records linked to this visit.</div>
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
              <button className="oa-arb" onClick={addFindingRow} disabled={findingLoading}>+ Add Clinical Finding</button>
            </div>
          )}
        </div>

        <div className="oa-mft">
          <span className="oa-sm" />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="oa-obtn danger" onClick={handleDeactivate} disabled={deactivating || saving}>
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
