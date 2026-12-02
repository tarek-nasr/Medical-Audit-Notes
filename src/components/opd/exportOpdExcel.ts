import * as XLSX from 'xlsx';
import type { Cpg_egy_medicationauditnotes } from '../../generated/models/Cpg_egy_medicationauditnotesModel';
import type { Cpg_egy_lostopportunities } from '../../generated/models/Cpg_egy_lostopportunitiesModel';
import { Cpg_egy_lostopportunitiesService } from '../../dataverse/services';
import type { Cpg_overuses } from '../../generated/models/Cpg_overusesModel';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import { Cpg_overusesService } from '../../dataverse/services';
import { fetchAllPages } from '../../utils/dataverse';
import { Cpg_egy_medicationauditnotescpg_aiaccuracy, Cpg_egy_medicationauditnotescpg_calltoaction, Cpg_egy_medicationauditnotescpg_diseasestatus, Cpg_egy_medicationauditnotescpg_followuprequests, Cpg_egy_medicationauditnotescpg_gendername, Cpg_egy_medicationauditnotescpg_opportunity, Cpg_egy_medicationauditnotescpg_ttpstatus, Cpg_egy_medicationauditnotescpg_visitstatus } from '../../generated/models/Cpg_egy_medicationauditnotesModel';
import { Cpg_egy_lostopportunitiescpg_status, Cpg_egy_lostopportunitiescpg_type } from '../../generated/models/Cpg_egy_lostopportunitiesModel';
import { formatted, label, withBlankCells } from '../../utils/exportLabels';

function bool(v?: boolean | null): string {
  return v === true ? 'Yes' : v === false ? 'No' : '';
}

function num(v?: number | null): string | number {
  return v != null ? v : '';
}

function date(v?: string): string {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB');
}

// For clock-time columns (see utils/dates.ts): the stored value's own date, unconverted.
function clockDate(v?: string): string {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { timeZone: 'UTC' });
}

function deduplicateDiagnosis(raw?: string): string {
  if (!raw) return '';
  const parts = raw.includes(', ') ? raw.split(', ') : raw.split(',');
  const seen = new Set<string>();
  return parts
    .map((s) => s.trim())
    .filter((s) => {
      if (!s) return false;
      const key = s.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join(', ');
}

const LO_TYPE_CLV = 769380001;

function lostOpportunitySummary(list: Cpg_egy_lostopportunities[] | undefined): { count: number; detail: string } {
  if (!list || !list.length) return { count: 0, detail: '' };
  const parts = list.map((r) => {
    const clvCmpPart = r.cpg_type === LO_TYPE_CLV ? `CLV: ${formatted(r, '_cpg_clv_value')}` : `CMP: ${formatted(r, '_cpg_cmp_value')}`;
    const price = r.cpg_price ?? r.cpg_clvprice;
    return `[Type: ${label(Cpg_egy_lostopportunitiescpg_type, r.cpg_type)}, ${clvCmpPart}, Price: ${price != null ? price : ''}, Status: ${label(Cpg_egy_lostopportunitiescpg_status, r.cpg_status)}, Physician's Comment: ${r.cpg_physicianscomment || ''}, Medical Audit Comment: ${r.cpg_medicalauditcomment || ''}]`;
  });
  return { count: list.length, detail: parts.join(',') };
}

// cpg_overusecategory/cpg_overusereason labels come from the generated enum maps — the SDK never
// fills the "…name" FormattedValue companions (same approach as the Overuses list pages).
function overuseSummary(list: Cpg_overuses[] | undefined): { count: number; detail: string } {
  if (!list || !list.length) return { count: 0, detail: '' };
  const parts = list.map((r) => {
    return `[Overuse: ${bool(r.cpg_overuse)}, Category: ${r.cpg_overusecategory != null ? Cpg_overusescpg_overusecategory[r.cpg_overusecategory] ?? '' : ''}, Reason: ${r.cpg_overusereason != null ? Cpg_overusescpg_overusereason[r.cpg_overusereason] ?? '' : ''}, Gap: ${bool(r.cpg_documentationgap)}, Audit Comment: ${r.cpg_auditorcomment || ''}, Reply: ${r.cpg_physicianreply || ''}]`;
  });
  return { count: list.length, detail: parts.join(',') };
}

/** Exports the given (already filtered/sorted) rows plus their linked Lost Opportunities and Overuses to a single Excel sheet. */
export async function exportOpdToExcel(rows: Cpg_egy_medicationauditnotes[]): Promise<number> {
  const [loList, ovList] = await Promise.all([
    fetchAllPages((skipToken) =>
      Cpg_egy_lostopportunitiesService.getAll({
        select: [
          'cpg_egy_lostopportunityid',
          'cpg_type',
          'cpg_status',
          'cpg_medicalauditcomment',
          'cpg_physicianscomment',
          'cpg_price',
          'cpg_clvprice',
          '_cpg_clv_value',
          '_cpg_cmp_value',
          '_cpg_patient_value',
        ],
        filter: 'statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
    fetchAllPages((skipToken) =>
      Cpg_overusesService.getAll({
        select: ['cpg_overuseid', 'cpg_overuse', 'cpg_overusecategory', 'cpg_overusereason', 'cpg_documentationgap', 'cpg_auditorcomment', 'cpg_physicianreply', '_cpg_patientopd_egy_value'],
        filter: '_cpg_patientopd_egy_value ne null and statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
  ]);
  const loByParent = new Map<string, Cpg_egy_lostopportunities[]>();
  loList.forEach((lo) => {
    const key = lo._cpg_patient_value;
    if (!key) return;
    const list = loByParent.get(key) ?? [];
    list.push(lo);
    loByParent.set(key, list);
  });

  const ovByParent = new Map<string, Cpg_overuses[]>();
  ovList.forEach((ov) => {
    const key = ov._cpg_patientopd_egy_value;
    if (!key) return;
    const list = ovByParent.get(key) ?? [];
    list.push(ov);
    ovByParent.set(key, list);
  });

  const exportRows = rows.map((v) => {
    const lo = lostOpportunitySummary(loByParent.get(v.cpg_egy_medicationauditnoteid));
    const ov = overuseSummary(ovByParent.get(v.cpg_egy_medicationauditnoteid));
    return {
      'File Reviewed': v.cpg_filereviewed || '',
      'Empty File': bool(v.cpg_emptyfile),
      'Auditor Name': formatted(v, '_cpg_auditorname_value'),
      'Audit Date': date(v.cpg_auditdate),
      'Created On': date(v.createdon),
      'Business Unit': formatted(v, '_cpg_businessunit_value'),
      'Episode key': v.cpg_episodekey || '',
      'File Number/Patient ID': v.cpg_filenumberpatientid || '',
      'Patient Name': v.cpg_patientname || '',
      Age: num(v.cpg_agerange),
      Date: clockDate(v.cpg_date),
      'Payment Type': v.cpg_paymenttype || '',
      Accounts: v.cpg_accounts || '',
      'Sub Accounts': v.cpg_subaccounts || '',
      Gender: label(Cpg_egy_medicationauditnotescpg_gendername, v.cpg_gendername),
      'Mobile Number': v.cpg_mobilenumber || '',
      Diagnosis: deduplicateDiagnosis(v.cpg_diagnosis2),
      'Doctor Name (DotCare)': v.cpg_doctornamedotcare || '',
      'Doctor Name': formatted(v, '_cpg_doctorname_value'),
      'Doctor Email': v.cpg_doctoremail || '',
      'Specialty (DotCare)': v.cpg_specialtydotcare || '',
      Specialties: formatted(v, '_cpg_specialties_value'),
      'Specialty.Code': v.cpg_specialtycode || '',
      '2nd Diagnosis': v.cpg_nddiagnosis || '',
      'Final Diagnosis': v.cpg_finaldiagnosis || '',
      'Visit Status': label(Cpg_egy_medicationauditnotescpg_visitstatus, v.cpg_visitstatus),
      'Disease Status': label(Cpg_egy_medicationauditnotescpg_diseasestatus, v.cpg_diseasestatus),
      'Clinical Outcome Status': label(Cpg_egy_medicationauditnotescpg_ttpstatus, v.cpg_ttpstatus),
      'Follow Up Requests': label(Cpg_egy_medicationauditnotescpg_followuprequests, v.cpg_followuprequests),
      'Risk Factor 1': formatted(v, '_cpg_riskfactor1_value'),
      'Risk factor 2': formatted(v, '_cpg_riskfactor2_value'),
      'Risk Factor 3': v.cpg_riskfactor3 || '',
      'Lab Finding': v.cpg_labfinding || '',
      'Rad Finding': v.cpg_radfinding || '',
      'Chief Complain': v.cpg_chiefcomplain || '',
      Comorbidities: bool(v.cpg_comorbidities),
      'Diagnosis Value': bool(v.cpg_diagnosis),
      'Chief complain 2': bool(v.cpg_chiefcomplain2),
      'Treatment Plan (Plan of Care)': bool(v.cpg_treatmentplanplanofcare),
      Allergy: bool(v.cpg_allergy),
      'Clinical Examination': bool(v.cpg_clinicalexamination),
      History: bool(v.cpg_history),
      'ICD-10 Diagnosis Accuracy': bool(v.cpg_accuratefile),
      'Documentation Quality': num(v.cpg_documentation),
      'TTP Plane': v.cpg_ttplane || '',
      'TTP Leads Date To Call': date(v.cpg_ttpleadsdatetocall),
      'Services Requested': num(v.cpg_servicesrequested),
      'Services Done': num(v.cpg_servicesdone),
      'Services Required': num(v.cpg_servicesrequired),
      'CPG Compliance': num(v.cpg_cpgcompliance),
      'CLV Count': num(v.cpg_clvcount),
      'CLV Value': num(v.cpg_clvvalue),
      'Recommendation For Clinical Variance': v.cpg_recommendationforclinicalvariance || '',
      'Clinical Variance Date To Call': date(v.cpg_clinicalvariancedatetocall),
      'Recommendation For Leakage': v.cpg_recommendationforleakage || '',
      'Leakage Date to Call': date(v.cpg_leakagedatetocall),
      'CMP Count': num(v.cpg_cmpcount),
      'Recommendation For Comprehensiveness': v.cpg_recommendationforcomprehensiveness || '',
      'Comprehensiveness Date To Call': date(v.cpg_comprehensivenessdatetocall),
      Wellness: v.cpg_wellness || '',
      'Well Leads Date': date(v.cpg_wellleadsdate),
      'Screening Programs': formatted(v, '_cpg_screeningprograms_value'),
      'Medical Teams/COE': formatted(v, '_cpg_medicalteamscoe_value'),
      'Service Unjustified': v.cpg_serviceunjustified || '',
      Opportunity: label(Cpg_egy_medicationauditnotescpg_opportunity, v.cpg_opportunity),
      'Call to Action': label(Cpg_egy_medicationauditnotescpg_calltoaction, v.cpg_calltoaction),
      'Audit Note': v.cpg_auditnote || '',
      'Lost Opportunities Count': lo.count,
      'Lost Opportunities Detail': lo.detail,
      'Overuse Count': ov.count,
      'Overuse Detail': ov.detail,
      'Chief Complain (AI)': v.cpg_chiefcomplainai || '',
      'Clinical Examination (AI)': v.cpg_clinicalexaminationai || '',
      'Diagnosis (AI)': v.cpg_diagnosisai || '',
      'History (AI)': v.cpg_historyai || '',
      'Treatment Plan (AI)': v.cpg_treatmentplanai || '',
      'Arabic Treatment Plan AI': v.cpg_arabictreatmentplanai || '',
      'Comorbidities AI': v.cpg_comorbiditiesai || '',
      'Final Diagnosis (AI)': v.cpg_finaldiagnosisai || '',
      '2nd Diagnosis (AI)': v.cpg_nddiagnosisai || '',
      'ICD-10 Accuracy (AI)': v.cpg_icd10accuracyai || '',
      'AI Accuracy': label(Cpg_egy_medicationauditnotescpg_aiaccuracy, v.cpg_aiaccuracy),
      'AI Reviewed': bool(v.cpg_aireviewed),
      'AI Defect': v.cpg_aidefect || '',
      'Visit ID': v.cpg_visit_id || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(exportRows.map(withBlankCells));
  if (exportRows.length) {
    const headers = Object.keys(exportRows[0]);
    ws['!cols'] = headers.map((h) => ({
      wch: Math.min(Math.max(h.length, ...exportRows.map((r) => String((r as Record<string, unknown>)[h] ?? '').length)) + 2, 60),
    }));
    const lastCol = XLSX.utils.encode_col(headers.length - 1);
    ws['!autofilter'] = { ref: `A1:${lastCol}${exportRows.length + 1}` };
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'EGY OPD Medical Audit');
  XLSX.writeFile(wb, `EGY_OPD_Medical_Audit_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  return exportRows.length;
}
