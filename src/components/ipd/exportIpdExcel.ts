import * as XLSX from 'xlsx';
import type { Ipd_visits } from '../../generated/models/Ipd_visitsModel';
import { Ipd_visitscpg_admissionstatus } from '../../generated/models/Ipd_visitsModel';
import type { Cpg_egy_ipdmedicalaudits } from '../../generated/models/Cpg_egy_ipdmedicalauditsModel';
import {
  Cpg_egy_ipdmedicalauditscpg_auditteam,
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
import type { Cpg_clinicalfindings } from '../../generated/models/Cpg_clinicalfindingsModel';
import { Cpg_clinicalfindingscpg_correctiveactionstatus, Cpg_clinicalfindingscpg_findingcategory, Cpg_clinicalfindingscpg_findingseverity, Cpg_clinicalfindingscpg_preventiveactionstatus } from '../../generated/models/Cpg_clinicalfindingsModel';
import { Cpg_clinicalfindingsService } from '../../dataverse/services';
import type { Cpg_overuses } from '../../generated/models/Cpg_overusesModel';
import { Cpg_overusescpg_overusecategory, Cpg_overusescpg_overusereason } from '../../generated/models/Cpg_overusesModel';
import { Cpg_overusesService } from '../../dataverse/services';
import { fetchAllPages } from '../../utils/dataverse';
import { formatted, label, labels, withBlankCells } from '../../utils/exportLabels';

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

function findingsSummary(list: Cpg_clinicalfindings[] | undefined): { count: number; detail: string } {
  if (!list || !list.length) return { count: 0, detail: '' };
  const parts = list.map((r) => {
    return `[Finding: ${r.cpg_findingtext || ''}, Category: ${label(Cpg_clinicalfindingscpg_findingcategory, r.cpg_findingcategory)}, Severity: ${label(Cpg_clinicalfindingscpg_findingseverity, r.cpg_findingseverity)}, Repeat: ${bool(r.cpg_findingrepeated)}, Responsible: ${formatted(r, '_cpg_responsible_value')}, Corr. Action: ${r.cpg_correctiveaction || ''}, Corr. Owner: ${formatted(r, '_cpg_correctivetaskowner_value')}, Corr. Status: ${label(Cpg_clinicalfindingscpg_correctiveactionstatus, r.cpg_correctiveactionstatus)}, Prev. Action: ${r.cpg_preventiveaction || ''}, Prev. Owner: ${formatted(r, '_cpg_preventivetaskowner_value')}, Prev. Status: ${label(Cpg_clinicalfindingscpg_preventiveactionstatus, r.cpg_preventiveactionstatus)}]`;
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
          '_cpg_responsible_value',
          'cpg_correctiveactionstatus',
          'cpg_preventiveactionstatus',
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
      'Admission Status': label(Ipd_visitscpg_admissionstatus, v.cpg_admissionstatus),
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
      'Accommodation Start Date': clockDate(v.ipd_accommodationstartdate),
      'Accommodation End Date': date(v.ipd_accommodationenddate),
      'Medical Discharge Date': clockDate(v.ipd_medicaldischargedate),
      'Examination Date': clockDate(v.ipd_examinationdate),
      'Episode Key': v.ipd_episodekey || '',

      // Audit
      'Audit Status': a ? 'Audited' : 'Pending',
      'Auditor Name': formatted(a, '_cpg_auditorname_value'),
      'Audit Team': label(Cpg_egy_ipdmedicalauditscpg_auditteam, a?.cpg_auditteam),
      'Audit Date': a ? date(a.cpg_auditdate || a.modifiedon) : '',
      'File Reviewed': a?.cpg_filereviewed || '',
      'Provisional Diagnosis': label(Cpg_egy_ipdmedicalauditscpg_provisionaldiagnosis, a?.cpg_provisionaldiagnosis),
      'Final Diagnosis': label(Cpg_egy_ipdmedicalauditscpg_finaldiagnosis, a?.cpg_finaldiagnosis),
      'ICD Chosen': label(Cpg_egy_ipdmedicalauditscpg_icdchosen, a?.cpg_icdchosen),
      'ICD-10 Accuracy': label(Cpg_egy_ipdmedicalauditscpg_icd10accuracy, a?.cpg_icd10accuracy),
      History: label(Cpg_egy_ipdmedicalauditscpg_history, a?.cpg_history),
      'Clinical Assessment': label(Cpg_egy_ipdmedicalauditscpg_clinicalassessment, a?.cpg_clinicalassessment),
      Handover: label(Cpg_egy_ipdmedicalauditscpg_handover, a?.cpg_handover),
      Discharge: label(Cpg_egy_ipdmedicalauditscpg_discharge, a?.cpg_discharge),
      'Management Plan Presence': label(Cpg_egy_ipdmedicalauditscpg_managementplanpresence, a?.cpg_managementplanpresence),
      'Management Plan Quality': label(Cpg_egy_ipdmedicalauditscpg_managementplanquality, a?.cpg_managementplanquality),
      'Management Plan Comment': a?.cpg_managementplancomment || '',
      'VTE Assessment Available?': label(Cpg_egy_ipdmedicalauditscpg_isavteassessmentavailableforthepatient, a?.cpg_isavteassessmentavailableforthepatient),
      'Coagulation Status Correct?': label(Cpg_egy_ipdmedicalauditscpg_isthecoagulationstatuscorrect, a?.cpg_isthecoagulationstatuscorrect),
      'VTE Score Accurate?': label(Cpg_egy_ipdmedicalauditscpg_isthevtescoreaccurate, a?.cpg_isthevtescoreaccurate),
      'CPG Compliance Status': label(Cpg_egy_ipdmedicalauditscpg_cpgcompliancestatus, a?.cpg_cpgcompliancestatus),
      '30-Day Readmission': a ? bool(a.cpg_dayreadmission) : '',
      'Morbidity Trigger': a ? bool(a.cpg_morbiditytrigger) : '',
      'Morbidity Discussed': a ? bool(a.cpg_morbiditydiscussed) : '',
      'Morbidity Finalized': a ? bool(a.cpg_morbidityfinalized) : '',
      'Morbidity Trigger Types': labels(Cpg_egy_ipdmedicalauditscpg_morbiditytriggertypes, a?.cpg_morbiditytriggertypes),
      'Comprehensive Opportunity': labels(Cpg_egy_ipdmedicalauditscpg_comprehensiveopportunity, a?.cpg_comprehensiveopportunity),
      'Comprehensive Call to Action': a ? date(a.cpg_comprehensivecalltoaction) : '',
      'Patient Clinical Outcome': label(Cpg_egy_ipdmedicalauditscpg_patientclinicaloutcome, a?.cpg_patientclinicaloutcome),
      'Operative Case': a ? bool(a.cpg_operativecase) : '',
      'Pre Anesthesia Documentation': label(Cpg_egy_ipdmedicalauditscpg_preanesthesiadocumentation, a?.cpg_preanesthesiadocumentation),
      'Operative Notes Match Operation Code?': label(Cpg_egy_ipdmedicalauditscpg_operativenotesmatchoperationcode, a?.cpg_operativenotesmatchoperationcode),
      'Auditor Comments on OR Notes': a?.cpg_auditorcommentsonornotes || '',
      'Indication for Surgery Documentation?': a ? bool(a.cpg_indicationforsurgerydocumentation) : '',
      'Operative Notes': label(Cpg_egy_ipdmedicalauditscpg_operativenotes, a?.cpg_operativenotes),
      'Post Operative Instructions Documented and Clear': label(Cpg_egy_ipdmedicalauditscpg_postoperativeinstructionsdocumentedandclear, a?.cpg_postoperativeinstructionsdocumentedandclear),
      'Audit Notes': a?.cpg_auditnotes || '',

      'Clinical Findings Count': cf.count,
      'Clinical Findings Detail': cf.detail,
      'Overuse Count': ov.count,
      'Overuse Detail': ov.detail,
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
  XLSX.utils.book_append_sheet(wb, ws, 'IPD Medical Audit');
  XLSX.writeFile(wb, `IPD_Medical_Audit_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  return exportRows.length;
}
