import * as XLSX from 'xlsx';
import type { Ipd_visits } from '../../generated/models/Ipd_visitsModel';
import type { Cpg_egy_ipdmedicalaudits } from '../../generated/models/Cpg_egy_ipdmedicalauditsModel';
import type { Cpg_clinicalfindings } from '../../generated/models/Cpg_clinicalfindingsModel';
import { Cpg_clinicalfindingsService } from '../../dataverse/services';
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

function findingsSummary(list: Cpg_clinicalfindings[] | undefined): { count: number; detail: string } {
  if (!list || !list.length) return { count: 0, detail: '' };
  const parts = list.map((r) => {
    return `[Finding: ${r.cpg_findingtext || ''}, Category: ${r.cpg_findingcategoryname || ''}, Severity: ${r.cpg_findingseverityname || ''}, Repeat: ${bool(r.cpg_findingrepeated)}, Corr. Action: ${r.cpg_correctiveaction || ''}, Corr. Owner: ${r.cpg_correctivetaskownername || ''}, Prev. Action: ${r.cpg_preventiveaction || ''}, Prev. Owner: ${r.cpg_preventivetaskownername || ''}]`;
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

/**
 * Exports the given (already filtered/sorted) visits, joined with their audit record (if any),
 * plus each audit's linked Clinical Findings and Overuses, to a single Excel sheet.
 */
export async function exportIpdToExcel(visits: Ipd_visits[], auditMap: Map<string, Cpg_egy_ipdmedicalaudits>): Promise<number> {
  const [cfList, ovList] = await Promise.all([
    fetchAllPages((skipToken) =>
      Cpg_clinicalfindingsService.getAll({
        select: [
          'cpg_clinicalfindingid',
          'cpg_findingtext',
          'cpg_findingcategory',
          'cpg_findingseverity',
          'cpg_findingrepeated',
          'cpg_correctiveaction',
          'cpg_preventiveaction',
          '_cpg_correctivetaskowner_value',
          '_cpg_preventivetaskowner_value',
          '_cpg_egy_ipdmedicalaudit_value',
        ],
        filter: '_cpg_egy_ipdmedicalaudit_value ne null and statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
    fetchAllPages((skipToken) =>
      Cpg_overusesService.getAll({
        select: ['cpg_overuseid', 'cpg_overuse', 'cpg_overusecategory', 'cpg_overusereason', 'cpg_documentationgap', 'cpg_auditorcomment', 'cpg_physicianreply', '_cpg_patient_value'],
        filter: '_cpg_patient_value ne null and statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
  ]);

  const cfByAudit = new Map<string, Cpg_clinicalfindings[]>();
  cfList.forEach((r) => {
    const key = r._cpg_egy_ipdmedicalaudit_value;
    if (!key) return;
    const list = cfByAudit.get(key) ?? [];
    list.push(r);
    cfByAudit.set(key, list);
  });

  const ovByAudit = new Map<string, Cpg_overuses[]>();
  ovList.forEach((r) => {
    const key = r._cpg_patient_value;
    if (!key) return;
    const list = ovByAudit.get(key) ?? [];
    list.push(r);
    ovByAudit.set(key, list);
  });

  const exportRows = visits.map((v) => {
    const a = auditMap.get(v.ipd_visitid) || null;
    const aid = a?.cpg_egy_ipdmedicalauditid;
    const cf = findingsSummary(aid ? cfByAudit.get(aid) : undefined);
    const ov = overuseSummary(aid ? ovByAudit.get(aid) : undefined);

    return {
      // Visit
      'Visit ID': v.ipd_name || '',
      'Patient Name': v.sickleav_patientname || '',
      'Patient Code': v.ipd_patientcode || '',
      'Patient Phone': v.cpg_phonenumber || '',
      'Patient Age': num(v.cpg_patientage),
      'Business Unit': v.ipd_bu || '',
      'Admission Status': v.cpg_admissionstatusname || '',
      'Main Specialty': v.ipd_mainspecialty || '',
      Diagnosis: v.ipd_diagnosis || '',
      'Actual Class': v.ipd_actualclass || '',
      'Effective Class': v.ipd_effectiveclass || '',
      Floor: v.ipd_floor || '',
      'Bed Name': v.ipd_bedname || '',
      'Building Name': v.ipd_buildingname || '',
      'Financial Status': v.ipd_financialstatus || '',
      'Contractor Company': v.ipd_contractorcompany || '',
      'Doctor Name': v.ipd_doctorname || '',
      'Accommodation Start Date': date(v.ipd_accommodationstartdate),
      'Accommodation End Date': date(v.ipd_accommodationenddate),
      'Medical Discharge Date': date(v.ipd_medicaldischargedate),
      'Examination Date': date(v.ipd_examinationdate),
      'Episode Key': v.ipd_episodekey || '',
      'Visit Owner': v.owneridname || '',

      // Audit
      'Audit Status': a ? 'Audited' : 'Pending',
      'Auditor Name': a?.cpg_auditornamename || '',
      'Audit Team': a?.cpg_auditteamname || '',
      'Audit Date': a ? date(a.cpg_auditdate || a.modifiedon) : '',
      'Audit Owner': a?.owneridname || '',
      'Audit Created By': a?.createdbyname || '',
      'Audit Created On': a ? date(a.createdon) : '',
      'File Reviewed': a?.cpg_filereviewed || '',
      'Provisional Diagnosis': a?.cpg_provisionaldiagnosisname || '',
      'Final Diagnosis': a?.cpg_finaldiagnosisname || '',
      'ICD Chosen': a?.cpg_icdchosenname || '',
      'ICD-10 Accuracy': a?.cpg_icd10accuracyname || '',
      History: a?.cpg_historyname || '',
      'Clinical Assessment': a?.cpg_clinicalassessmentname || '',
      Handover: a?.cpg_handovername || '',
      Discharge: a?.cpg_dischargename || '',
      'Management Plan Presence': a?.cpg_managementplanpresencename || '',
      'Management Plan Quality': a?.cpg_managementplanqualityname || '',
      'Management Plan Comment': a?.cpg_managementplancomment || '',
      'VTE Assessment Available?': a?.cpg_isavteassessmentavailableforthepatientname || '',
      'Coagulation Status Correct?': a?.cpg_isthecoagulationstatuscorrectname || '',
      'VTE Score Accurate?': a?.cpg_isthevtescoreaccuratename || '',
      'CPG Compliance Status': a?.cpg_cpgcompliancestatusname || '',
      '30-Day Readmission': a ? bool(a.cpg_dayreadmission) : '',
      'Morbidity Trigger': a ? bool(a.cpg_morbiditytrigger) : '',
      'Morbidity Discussed': a ? bool(a.cpg_morbiditydiscussed) : '',
      'Morbidity Finalized': a ? bool(a.cpg_morbidityfinalized) : '',
      'Morbidity Trigger Types': a?.cpg_morbiditytriggertypesname || '',
      'Comprehensive Opportunity': a?.cpg_comprehensiveopportunityname || '',
      'Comprehensive Call to Action': a ? date(a.cpg_comprehensivecalltoaction) : '',
      'Patient Clinical Outcome': a?.cpg_patientclinicaloutcomename || '',
      'Operative Case': a ? bool(a.cpg_operativecase) : '',
      'Pre Anesthesia Documentation': a?.cpg_preanesthesiadocumentationname || '',
      'Operative Notes Match Operation Code?': a?.cpg_operativenotesmatchoperationcodename || '',
      'Auditor Comments on OR Notes': a?.cpg_auditorcommentsonornotes || '',
      'Indication for Surgery Documentation?': a ? bool(a.cpg_indicationforsurgerydocumentation) : '',
      'Operative Notes': a?.cpg_operativenotesname || '',
      'Post Operative Instructions Documented and Clear': a?.cpg_postoperativeinstructionsdocumentedandclearname || '',

      'Clinical Findings Count': cf.count,
      'Clinical Findings Detail': cf.detail,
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
  XLSX.utils.book_append_sheet(wb, ws, 'IPD Medical Audit');
  XLSX.writeFile(wb, `IPD_Medical_Audit_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  return exportRows.length;
}
