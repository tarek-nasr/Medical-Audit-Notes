import * as XLSX from 'xlsx';
import type { Cpg_egy_dentalauditnoteses } from '../../generated/models/Cpg_egy_dentalauditnotesesModel';
import type { Cpg_ksa_dentalauditnoteses } from '../../generated/models/Cpg_ksa_dentalauditnotesesModel';
import type { Cpg_egy_dentallostopportunities } from '../../generated/models/Cpg_egy_dentallostopportunitiesModel';
import type { Cpg_ksa_dentallostopportunities } from '../../generated/models/Cpg_ksa_dentallostopportunitiesModel';
import { Cpg_egy_dentallostopportunitiescpg_status, Cpg_egy_dentallostopportunitiescpg_type } from '../../generated/models/Cpg_egy_dentallostopportunitiesModel';
import { Cpg_ksa_dentallostopportunitiescpg_status, Cpg_ksa_dentallostopportunitiescpg_type } from '../../generated/models/Cpg_ksa_dentallostopportunitiesModel';
import { Cpg_egy_dentallostopportunitiesService } from '../../dataverse/services';
import { Cpg_ksa_dentallostopportunitiesService } from '../../dataverse/services';
import { Cpg_egy_clvdentalsService } from '../../dataverse/services';
import { Cpg_ksa_clvdentalsService } from '../../dataverse/services';
import { Cpg_egy_ttp_dentalsService } from '../../dataverse/services';
import { Cpg_ksa_ttp_dentalsService } from '../../dataverse/services';
import { fetchAllPages } from '../../utils/dataverse';
import { Cpg_egy_dentalauditnotesescpg_calltoaction } from '../../generated/models/Cpg_egy_dentalauditnotesesModel';
import { Cpg_ksa_dentalauditnotesescpg_calltoaction } from '../../generated/models/Cpg_ksa_dentalauditnotesesModel';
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

function loDetail(type?: string, clvOrTtpName?: string, price?: number, status?: string, dentistComment?: string, auditComment?: string): string {
  return `[Type: ${type || ''}, Service: ${clvOrTtpName || ''}, Price: ${price != null ? price : ''}, Status: ${status || ''}, Dentist Comment: ${dentistComment || ''}, Audit Comment: ${auditComment || ''}]`;
}

function writeSheet(exportRows: Record<string, unknown>[], sheetName: string, filePrefix: string): number {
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
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filePrefix}_${new Date().toISOString().split('T')[0]}.xlsx`);
  return exportRows.length;
}

/** Patient (Dental Audit Notes) fields the Lost Opportunity lists $expand via the cpg_Patient lookup. */
export interface DentalLoPatient {
  cpg_patientname?: string;
  cpg_mobilenumber?: string;
  cpg_filenumberpatientid?: string;
  cpg_paymenttype?: string;
  cpg_account?: string;
  cpg_subaccount?: string;
  cpg_followup?: string;
  cpg_doctornamedotcare?: string;
  cpg_auditnotes?: string;
  cpg_bu?: string;
  cpg_calltoaction?: number;
  cpg_date?: string;
  cpg_revieweddr?: string;
  cpg_auditdate?: string;
  cpg_specialty?: string;
}

export const DENTAL_LO_PATIENT_SELECT = [
  'cpg_patientname',
  'cpg_mobilenumber',
  'cpg_filenumberpatientid',
  'cpg_paymenttype',
  'cpg_account',
  'cpg_subaccount',
  'cpg_followup',
  'cpg_doctornamedotcare',
  'cpg_auditnotes',
  'cpg_bu',
  'cpg_calltoaction',
  'cpg_date',
  'cpg_revieweddr',
  'cpg_auditdate',
  'cpg_specialty',
];

interface DentalLoRow {
  cpg_type?: number;
  cpg_status?: number;
  _cpg_clv_value?: string;
  _cpg_ttp_value?: string;
  cpg_dentistscomment?: string;
  cpg_dentalauditcomment?: string;
}

/** The patient fields come back inline on each Lost Opportunity row via $expand of the cpg_Patient lookup. */
export function dentalLoPatient(r: object): DentalLoPatient | undefined {
  return (r as { cpg_Patient?: DentalLoPatient | null }).cpg_Patient ?? undefined;
}

// Columns mirror the Dataverse "Export to Excel" of the Dental Lost Opportunities view.
function dentalLoExportRows(
  rows: DentalLoRow[],
  typeMap: Record<number, string>,
  statusMap: Record<number, string>,
  callToActionMap: Record<number, string>,
  clvNameById: Map<string, string>,
  ttpNameById: Map<string, string>,
): Record<string, unknown>[] {
  return rows.map((lo) => {
    const p = dentalLoPatient(lo);
    return {
      'Patient Name': p?.cpg_patientname || '',
      'Mobile Number': p?.cpg_mobilenumber || '',
      'File Number/Patient ID': p?.cpg_filenumberpatientid || '',
      Type: label(typeMap, lo.cpg_type),
      Status: label(statusMap, lo.cpg_status),
      'Payment Type': p?.cpg_paymenttype || '',
      Account: p?.cpg_account || '',
      'Sub Account': p?.cpg_subaccount || '',
      'Follow Up': p?.cpg_followup || '',
      'Doctor Name (DotCare)': p?.cpg_doctornamedotcare || '',
      TTP: ttpNameById.get(lo._cpg_ttp_value || '') || '',
      CLV: clvNameById.get(lo._cpg_clv_value || '') || '',
      'Dental Audit Comment': lo.cpg_dentalauditcomment || '',
      'Dentist’s Comment': lo.cpg_dentistscomment || '',
      'Audit Notes': p?.cpg_auditnotes || '',
      BU: p?.cpg_bu || '',
      'Call to Action': label(callToActionMap, p?.cpg_calltoaction),
      Date: clockDate(p?.cpg_date),
      'Reviewed Dr.': p?.cpg_revieweddr || '',
      'Audit Date': date(p?.cpg_auditdate),
    };
  });
}

/** Exports the given (already filtered) EGY Dental Lost Opportunity rows to a single Excel sheet. */
export function exportEgyDentalLostOpportunitiesToExcel(rows: Cpg_egy_dentallostopportunities[], clvNameById: Map<string, string>, ttpNameById: Map<string, string>): number {
  const exportRows = dentalLoExportRows(rows, Cpg_egy_dentallostopportunitiescpg_type, Cpg_egy_dentallostopportunitiescpg_status, Cpg_egy_dentalauditnotesescpg_calltoaction, clvNameById, ttpNameById);
  return writeSheet(exportRows, 'EGY Dental Lost Opportunities', 'EGY_Dental_Lost_Opportunities_Export');
}

/** Exports the given (already filtered) KSA Dental Lost Opportunity rows to a single Excel sheet. */
export function exportKsaDentalLostOpportunitiesToExcel(rows: Cpg_ksa_dentallostopportunities[], clvNameById: Map<string, string>, ttpNameById: Map<string, string>): number {
  const exportRows = dentalLoExportRows(rows, Cpg_ksa_dentallostopportunitiescpg_type, Cpg_ksa_dentallostopportunitiescpg_status, Cpg_ksa_dentalauditnotesescpg_calltoaction, clvNameById, ttpNameById);
  return writeSheet(exportRows, 'KSA Dental Lost Opportunities', 'KSA_Dental_Lost_Opportunities_Export');
}

/** Exports the given (already filtered/sorted) EGY Dental rows plus their linked Lost Opportunities to a single Excel sheet. */
export async function exportEgyDentalToExcel(rows: Cpg_egy_dentalauditnoteses[]): Promise<number> {
  // Only the Base interface's fields are real, selectable OData columns on the Lost Opportunity
  // table — the generated model's "extended" companions (cpg_clvname, cpg_ttpname, cpg_clvprice,
  // cpg_ttpprice, cpg_typename, cpg_statusname, ...) are not actual columns and a $select naming
  // one throws a hard 400. CLV/TTP service names are joined in separately below instead.
  const [loList, clvRows, ttpRows] = await Promise.all([
    fetchAllPages((skipToken) =>
      Cpg_egy_dentallostopportunitiesService.getAll({
        select: ['cpg_egy_dentallostopportunityid', 'cpg_type', 'cpg_status', 'cpg_clvfinalprice', 'cpg_ttpfinalprice', 'cpg_dentistscomment', 'cpg_dentalauditcomment', '_cpg_clv_value', '_cpg_ttp_value', '_cpg_patient_value'],
        filter: 'statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
    fetchAllPages((skipToken) => Cpg_egy_clvdentalsService.getAll({ select: ['cpg_egy_clvdentalid', 'cpg_clvservicename'], maxPageSize: 2000, skipToken })),
    fetchAllPages((skipToken) => Cpg_egy_ttp_dentalsService.getAll({ select: ['cpg_egy_ttp_dentalid', 'cpg_ttpservicename'], maxPageSize: 2000, skipToken })),
  ]);
  const clvNameById = new Map(clvRows.map((r) => [r.cpg_egy_clvdentalid, r.cpg_clvservicename]));
  const ttpNameById = new Map(ttpRows.map((r) => [r.cpg_egy_ttp_dentalid, r.cpg_ttpservicename]));
  const loByParent = new Map<string, Cpg_egy_dentallostopportunities[]>();
  loList.forEach((lo) => {
    const key = lo._cpg_patient_value;
    if (!key) return;
    const list = loByParent.get(key) ?? [];
    list.push(lo);
    loByParent.set(key, list);
  });

  const exportRows = rows.map((v) => {
    const list = loByParent.get(v.cpg_egy_dentalauditnotesid) ?? [];
    const details = list.map((lo) => {
      const isClv = lo.cpg_type === 769380001;
      return loDetail(
        lo.cpg_type != null ? Cpg_egy_dentallostopportunitiescpg_type[lo.cpg_type] : undefined,
        isClv ? clvNameById.get(lo._cpg_clv_value || '') : ttpNameById.get(lo._cpg_ttp_value || ''),
        isClv ? lo.cpg_clvfinalprice : lo.cpg_ttpfinalprice,
        lo.cpg_status != null ? Cpg_egy_dentallostopportunitiescpg_status[lo.cpg_status] : undefined,
        lo.cpg_dentistscomment,
        lo.cpg_dentalauditcomment,
      );
    });
    return {
      'File Reviewed': v.cpg_filereviewed || '',
      'Auditor Name': formatted(v, '_cpg_auditorname_value'),
      'Audit Date': date(v.cpg_auditdate),
      'Created On': date(v.createdon),
      'Patient Name': v.cpg_patientname || '',
      'File Number/Patient ID': v.cpg_filenumberpatientid || '',
      'Mobile Number': v.cpg_mobilenumber || '',
      'Examination Date': clockDate(v.cpg_date),
      'Doctor Name (DotCare)': v.cpg_doctornamedotcare || '',
      'Doctor Name': formatted(v, '_cpg_doctorname_value'),
      'Doctor Email': v.cpg_doctoremail || '',
      Specialty: v.cpg_specialty || '',
      Account: v.cpg_account || '',
      'Sub Account': v.cpg_subaccount || '',
      'Business Unit': v.cpg_bu || '',
      'Payment Type': v.cpg_paymenttype || '',
      'Follow Up': v.cpg_followup || '',
      'Documentation Compliance': bool(v.cpg_documentationcompliance),
      'TTP Compliance': bool(v.cpg_ttpcompliance),
      'Call to Action': label(Cpg_egy_dentalauditnotesescpg_calltoaction, v.cpg_calltoaction),
      'Reviewed Dr.': v.cpg_revieweddr || '',
      'Audit Notes': v.cpg_auditnotes || '',
      'CLV Count': num(v.cpg_clvcount),
      'CLV Value': num(v.cpg_clvvalue),
      'TTP Count': num(v.cpg_ttpcount),
      'TTP Value': num(v.cpg_ttpvalue),
      'Lost Opportunities Count': list.length,
      'Lost Opportunities Detail': details.join(','),
      'Visit ID': v.cpg_visit_id || '',
    };
  });

  return writeSheet(exportRows, 'EGY Dental Audit', 'EGY_Dental_Audit_Export');
}

/** Exports the given (already filtered/sorted) KSA Dental rows plus their linked Lost Opportunities to a single Excel sheet. */
export async function exportKsaDentalToExcel(rows: Cpg_ksa_dentalauditnoteses[]): Promise<number> {
  const [loList, clvRows, ttpRows] = await Promise.all([
    fetchAllPages((skipToken) =>
      Cpg_ksa_dentallostopportunitiesService.getAll({
        select: ['cpg_ksa_dentallostopportunityid', 'cpg_type', 'cpg_status', 'cpg_clvfinalprice', 'cpg_ttpfinalprice', 'cpg_dentistscomment', 'cpg_dentalauditcomment', '_cpg_clv_value', '_cpg_ttp_value', '_cpg_patient_value'],
        filter: 'statecode eq 0',
        maxPageSize: 2000,
        skipToken,
      }),
    ),
    fetchAllPages((skipToken) => Cpg_ksa_clvdentalsService.getAll({ select: ['cpg_ksa_clvdentalid', 'cpg_clvservicename'], maxPageSize: 2000, skipToken })),
    fetchAllPages((skipToken) => Cpg_ksa_ttp_dentalsService.getAll({ select: ['cpg_ksa_ttp_dentalid', 'cpg_servicename'], maxPageSize: 2000, skipToken })),
  ]);
  const clvNameById = new Map(clvRows.map((r) => [r.cpg_ksa_clvdentalid, r.cpg_clvservicename]));
  const ttpNameById = new Map(ttpRows.map((r) => [r.cpg_ksa_ttp_dentalid, r.cpg_servicename]));
  const loByParent = new Map<string, Cpg_ksa_dentallostopportunities[]>();
  loList.forEach((lo) => {
    const key = lo._cpg_patient_value;
    if (!key) return;
    const list = loByParent.get(key) ?? [];
    list.push(lo);
    loByParent.set(key, list);
  });

  const exportRows = rows.map((v) => {
    const list = loByParent.get(v.cpg_ksa_dentalauditnotesid) ?? [];
    const details = list.map((lo) => {
      const isClv = lo.cpg_type === 769380001;
      return loDetail(
        lo.cpg_type != null ? Cpg_ksa_dentallostopportunitiescpg_type[lo.cpg_type] : undefined,
        isClv ? clvNameById.get(lo._cpg_clv_value || '') : ttpNameById.get(lo._cpg_ttp_value || ''),
        isClv ? lo.cpg_clvfinalprice : lo.cpg_ttpfinalprice,
        lo.cpg_status != null ? Cpg_ksa_dentallostopportunitiescpg_status[lo.cpg_status] : undefined,
        lo.cpg_dentistscomment,
        lo.cpg_dentalauditcomment,
      );
    });
    return {
      'File Reviewed': v.cpg_filereviewed || '',
      'Auditor Name': formatted(v, '_cpg_auditorname_value'),
      'Audit Date': date(v.cpg_auditdate),
      'Created On': date(v.createdon),
      'Patient Name': v.cpg_patientname || '',
      'File Number/Patient ID': v.cpg_filenumberpatientid || '',
      'Mobile Number': v.cpg_mobilenumber || '',
      'Examination Date': clockDate(v.cpg_date),
      'Doctor Name (DotCare)': v.cpg_doctornamedotcare || '',
      'Doctor Name': formatted(v, '_cpg_doctorname_value'),
      'Doctor Email': v.cpg_doctoremail || '',
      Specialty: v.cpg_specialty || '',
      Account: v.cpg_account || '',
      'Sub Account': v.cpg_subaccount || '',
      'Business Unit': v.cpg_bu || '',
      'Payment Type': v.cpg_paymenttype || '',
      'Follow Up': v.cpg_followup || '',
      'Documentation Compliance': bool(v.cpg_documentationcompliance),
      'TTP Compliance': bool(v.cpg_ttpcompliance),
      'Call to Action': label(Cpg_ksa_dentalauditnotesescpg_calltoaction, v.cpg_calltoaction),
      'Reviewed Dr.': v.cpg_revieweddr || '',
      'Audit Notes': v.cpg_auditnotes || '',
      'CLV Count': num(v.cpg_clvcount),
      'CLV Value': num(v.cpg_clvvalue),
      'TTP Count': num(v.cpg_ttpcount),
      'TTP Value': num(v.cpg_ttpvalue),
      'Lost Opportunities Count': list.length,
      'Lost Opportunities Detail': details.join(','),
      'Visit ID': v.cpg_visit_id || '',
    };
  });

  return writeSheet(exportRows, 'KSA Dental Audit', 'KSA_Dental_Audit_Export');
}
