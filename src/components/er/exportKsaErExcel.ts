import * as XLSX from 'xlsx';
import type { Cpg_ksa_ermedicalauditnotes } from '../../generated/models/Cpg_ksa_ermedicalauditnotesModel';
import type { Cpg_ksalostopportunities } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { Cpg_ksalostopportunitiesService } from '../../dataverse/services';
import type { Cpg_overuses } from '../../generated/models/Cpg_overusesModel';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import { Cpg_overusesService } from '../../dataverse/services';
import { fetchAllPages } from '../../utils/dataverse';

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

function lostOpportunitySummary(list: Cpg_ksalostopportunities[] | undefined): { count: number; detail: string } {
  if (!list || !list.length) return { count: 0, detail: '' };
  const parts = list.map((r) => {
    const isCLV = r.cpg_typename === 'CLV';
    const clvCmpPart = isCLV ? `CLV: ${r.cpg_clvname || ''}` : `CMP: ${r.cpg_cmpname || ''}`;
    return `[Type: ${r.cpg_typename || ''}, ${clvCmpPart}, Price: ${r.cpg_price != null ? r.cpg_price : ''}, Status: ${r.cpg_statusname || ''}, Physician's Comment: ${r.cpg_physicianscomment || ''}, Medical Audit Comment: ${r.cpg_medicalauditcomment || ''}]`;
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
export async function exportKsaErToExcel(rows: Cpg_ksa_ermedicalauditnotes[]): Promise<number> {
  // cpg_ksalostopportunities is shared between KSA OPD and KSA ER — only rows linked via
  // _cpg_patienter_value (the ER side) belong here; OPD rows link via _cpg_patient_value.
  const [loList, ovList] = await Promise.all([
    fetchAllPages((skipToken) =>
      Cpg_ksalostopportunitiesService.getAll({
        select: ['cpg_ksalostopportunityid', 'cpg_type', 'cpg_status', 'cpg_medicalauditcomment', 'cpg_physicianscomment', '_cpg_clv_value', '_cpg_cmp_value', '_cpg_patienter_value'],
        filter: 'statecode eq 0 and _cpg_patienter_value ne null',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
    fetchAllPages((skipToken) =>
      Cpg_overusesService.getAll({
        select: ['cpg_overuseid', 'cpg_overuse', 'cpg_overusecategory', 'cpg_overusereason', 'cpg_documentationgap', 'cpg_auditorcomment', 'cpg_physicianreply', '_cpg_patienter_ksa_value'],
        filter: 'statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
  ]);

  const loByParent = new Map<string, Cpg_ksalostopportunities[]>();
  loList.forEach((lo) => {
    const key = lo._cpg_patienter_value;
    if (!key) return;
    const list = loByParent.get(key) ?? [];
    list.push(lo);
    loByParent.set(key, list);
  });

  const ovByParent = new Map<string, Cpg_overuses[]>();
  ovList.forEach((ov) => {
    const key = ov._cpg_patienter_ksa_value;
    if (!key) return;
    const list = ovByParent.get(key) ?? [];
    list.push(ov);
    ovByParent.set(key, list);
  });

  const exportRows = rows.map((v) => {
    const lo = lostOpportunitySummary(loByParent.get(v.cpg_ksa_ermedicalauditnoteid));
    const ov = overuseSummary(ovByParent.get(v.cpg_ksa_ermedicalauditnoteid));
    return {
      'File Reviewed': v.cpg_filereviewed || '',
      'Auditor Name': v.cpg_auditornamename || '',
      'Audit Date': date(v.cpg_auditdate),
      Owner: v.owneridname || '',
      'Created By': v.createdbyname || '',
      'Created On': date(v.createdon),
      'Business Unit': v.cpg_buname || '',
      'Episode key': v.cpg_episodekey || '',
      'File Number/Patient ID': v.cpg_filenumberpatientid || '',
      'Patient Name': v.cpg_patientname || '',
      Age: num(v.cpg_age),
      Date: date(v.cpg_date),
      'Payment Type': v.cpg_paymenttype || '',
      Accounts: v.cpg_accounts || '',
      'Sub Accounts': v.cpg_subaccounts || '',
      Gender: v.cpg_gendername || '',
      'Mobile Number': v.cpg_mobilenumber || '',
      Diagnosis: deduplicateDiagnosis(v.cpg_diagnosis),
      'Doctor Name (DotCare)': v.cpg_doctornamedotcare || '',
      'Doctor Name': v.cpg_doctornamename || '',
      'Doctor Email': v.cpg_doctoremail || '',
      'Specialty (DotCare)': v.cpg_specialtydotcare || '',
      Specialties: v.cpg_specialtiesname || '',
      'Specialty Code': v.cpg_specialtycode || '',
      '2nd Diagnosis': v.cpg_nddiagnosis || '',
      'Final Diagnosis': v.cpg_finaldiagnosis || '',
      'Disease Status': v.cpg_diseasestatusname || '',
      'Clinical Outcome Status': v.cpg_ttpstatusname || '',
      'Follow Up Requests': v.cpg_followuprequestsname || '',
      'Risk Factor 1': v.cpg_riskfactor1name || '',
      'Risk Factor 2': v.cpg_riskfactor2name || '',
      'Risk Factor 3': v.cpg_riskfactor3 || '',
      'Lab Finding': v.cpg_labfinding || '',
      'Rad Finding': v.cpg_radfinding || '',
      'Chief Complain': v.cpg_chiefcomplain || '',
      Comorbidities: bool(v.cpg_comorbidities),
      'Diagnosis Value': bool(v.cpg_diagnosisvalue),
      'Chief Complain 2': bool(v.cpg_chiefcomplain2),
      'Treatment Plan (Plan of Care)': bool(v.cpg_treatmentplanplanofcare),
      Allergy: bool(v.cpg_allergy),
      'Clinical Examination': bool(v.cpg_clinicalexamination),
      History: bool(v.cpg_history),
      'ICD-10 Diagnosis Accuracy': bool(v.cpg_icd10diagnosisaccuracy),
      'Indication For ER': bool(v.cpg_indicationforer),
      'Consultation Request': v.cpg_consultationrequestname || '',
      'ER Outcome': v.cpg_eroutcomename || '',
      'DAMA Reason': v.cpg_damareasonname || '',
      'Recommendation For TTP/FUP': v.cpg_recommendationforttpfupname || '',
      'TTP/FUP Date To Call': date(v.cpg_ttpfupdatetocall),
      'Services Requested': num(v.cpg_servicesrequested),
      'Services Done': num(v.cpg_servicesdone),
      'Services Required': num(v.cpg_servicesrequired),
      'CLV Count': num(v.cpg_clvcount),
      'CLV Value': num(v.cpg_clvvalue),
      'Recommendation For Clinical Variance': v.cpg_recommendationforclinicalvariance || '',
      'Clinical Variance Date To Call': date(v.cpg_clinicalvariancedatetocall),
      'Recommendation For Leakage': v.cpg_recommendationforleakage || '',
      'Leakage Date to Call': date(v.cpg_leakagedatetocall),
      'CMP Count': num(v.cpg_cmpcount),
      'Recommendation For Comprehensiveness': v.cpg_recommendationforcomprehensiveness || '',
      'Comprehensiveness Date To Call': date(v.cpg_comprehensivenessdatetocall),
      'Service Unjustified': v.cpg_serviceunjustified || '',
      Opportunity: v.cpg_opportunityname || '',
      'Call to Action': v.cpg_calltoactionname || '',
      'Audit Notes': v.cpg_auditnotes || '',
      'Lost Opportunities Count': lo.count,
      'Lost Opportunities Detail': lo.detail,
      'Overuse Count': ov.count,
      'Overuse Detail': ov.detail,
    };
  });

  const ws = XLSX.utils.json_to_sheet(exportRows);
  if (exportRows.length) {
    const headers = Object.keys(exportRows[0]);
    ws['!cols'] = headers.map((h) => ({
      wch: Math.min(Math.max(h.length, ...exportRows.map((r) => String((r as Record<string, unknown>)[h] ?? '').length)) + 2, 60),
    }));
    const lastCol = XLSX.utils.encode_col(headers.length - 1);
    ws['!autofilter'] = { ref: `A1:${lastCol}${exportRows.length + 1}` };
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'KSA ER Medical Audit');
  XLSX.writeFile(wb, `KSA_ER_Medical_Audit_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  return exportRows.length;
}
