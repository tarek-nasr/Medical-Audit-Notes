import { useEffect, useState } from 'react';
import type { Cpg_egy_dentalauditnoteses, Cpg_egy_dentalauditnotesesBase } from '../../generated/models/Cpg_egy_dentalauditnotesesModel';
import { Cpg_egy_dentalauditnotesescpg_calltoaction } from '../../generated/models/Cpg_egy_dentalauditnotesesModel';
import { Cpg_egy_dentalauditnotesesService } from '../../dataverse/services';
import { Cpg_egy_dentallostopportunitiesService } from '../../dataverse/services';
import type { Cpg_egy_dentallostopportunities } from '../../generated/models/Cpg_egy_dentallostopportunitiesModel';
import { Cpg_egy_dentallostopportunitiescpg_status } from '../../generated/models/Cpg_egy_dentallostopportunitiesModel';
import { Cpg_egy_clvdentalsService } from '../../dataverse/services';
import { Cpg_egy_ttp_dentalsService } from '../../dataverse/services';
import { SystemusersService } from '../../dataverse/services';
import { SearchableSelect, type SelectOption } from '../common/SearchableSelect';
import { searchDoctors } from '../../hooks/useRefLists';
import { useToast } from '../Toast';
import { Loader } from '../common/Loader';
import { useConfirm } from '../../hooks/useConfirm';
import { enumToOptions, YES_NO_OPTIONS } from '../opd/enumOptions';
import { formatDate, formatClockDate } from '../../utils/format';

interface EgyDentalAuditModalProps {
  record: Cpg_egy_dentalauditnoteses;
  onClose: () => void;
  onSaved: (updated: Cpg_egy_dentalauditnoteses) => void;
  onDeactivated: (id: string) => void;
}

type YesNo = boolean | null;

interface FormState {
  doctor: SelectOption | null;
  reviewedDr: string;
  documentationCompliance: YesNo;
  ttpCompliance: YesNo;
  callToAction: string;
  auditNotes: string;
}

const LO_TYPE_TTP = 769380000;
const LO_TYPE_CLV = 769380001;
const LO_STATUS_PENDING = 769380000;

interface LoRow {
  key: string;
  id?: string;
  isNew: boolean;
  type: number;
  status: number;
  dentistComment: string;
  auditComment: string;
  clv: SelectOption | null;
  ttp: SelectOption | null;
  clvPrice?: number;
  ttpPrice?: number;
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
function lookupOption(row: object, field: string): SelectOption | null {
  const r = row as Record<string, unknown>;
  const id = r[field];
  if (typeof id !== 'string' || !id) return null;
  const label = r[`${field}${FORMATTED}`];
  return { id, label: typeof label === 'string' && label ? label : id };
}

function initialForm(r: Cpg_egy_dentalauditnoteses): FormState {
  return {
    doctor: lookupOption(r, '_cpg_doctorname_value'),
    reviewedDr: r.cpg_revieweddr || '',
    documentationCompliance: r.cpg_documentationcompliance ?? null,
    ttpCompliance: r.cpg_ttpcompliance ?? null,
    callToAction: r.cpg_calltoaction != null ? String(r.cpg_calltoaction) : '',
    auditNotes: r.cpg_auditnotes || '',
  };
}

async function searchEgyClv(query: string): Promise<SelectOption[]> {
  const filter = query.trim() ? `contains(cpg_clvservicename,'${query.trim().replace(/'/g, "''")}')` : undefined;
  const result = await Cpg_egy_clvdentalsService.getAll({ select: ['cpg_egy_clvdentalid', 'cpg_clvservicename', 'cpg_clvprice'], filter, orderBy: ['cpg_clvservicename asc'], top: 30 });
  if (!result.success) return [];
  return result.data.filter((c) => c.cpg_clvservicename).map((c) => ({ id: c.cpg_egy_clvdentalid, label: c.cpg_clvservicename, sublabel: c.cpg_clvprice != null ? `Price: ${c.cpg_clvprice}` : undefined }));
}

async function searchEgyTtp(query: string): Promise<SelectOption[]> {
  const filter = query.trim() ? `contains(cpg_ttpservicename,'${query.trim().replace(/'/g, "''")}')` : undefined;
  const result = await Cpg_egy_ttp_dentalsService.getAll({ select: ['cpg_egy_ttp_dentalid', 'cpg_ttpservicename', 'cpg_ttpprice'], filter, orderBy: ['cpg_ttpservicename asc'], top: 30 });
  if (!result.success) return [];
  return result.data.filter((t) => t.cpg_ttpservicename).map((t) => ({ id: t.cpg_egy_ttp_dentalid, label: t.cpg_ttpservicename, sublabel: t.cpg_ttpprice != null ? `Price: ${t.cpg_ttpprice}` : undefined }));
}

async function fetchEgyClvPrice(id: string): Promise<number | undefined> {
  const res = await Cpg_egy_clvdentalsService.get(id, { select: ['cpg_egy_clvdentalid', 'cpg_clvprice'] });
  return res.success ? res.data.cpg_clvprice ?? undefined : undefined;
}
async function fetchEgyTtpPrice(id: string): Promise<number | undefined> {
  const res = await Cpg_egy_ttp_dentalsService.get(id, { select: ['cpg_egy_ttp_dentalid', 'cpg_ttpprice'] });
  return res.success ? res.data.cpg_ttpprice ?? undefined : undefined;
}

const MAX_TEXT_LEN = 2000;
// cpg_revieweddr is a single-line text column capped at 100 characters in Dataverse.
const MAX_REVIEWED_DR_LEN = 100;

export function EgyDentalAuditModal({ record, onClose, onSaved, onDeactivated }: EgyDentalAuditModalProps) {
  const toast = useToast();
  const [tab, setTab] = useState<'audit' | 'lo'>('audit');
  const [form, setForm] = useState<FormState>(() => initialForm(record));
  const [loRows, setLoRows] = useState<LoRow[]>([]);
  const [deletedLoIds, setDeletedLoIds] = useState<string[]>([]);
  const [loLoading, setLoLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [askConfirm, confirmDialog] = useConfirm();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isAudited = !!(record.cpg_auditdate || (record.cpg_filereviewed && record.cpg_filereviewed.includes('Yes')));

  useEffect(() => {
    // Reset the whole modal's local state when a different record is opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(initialForm(record));
    setTab('audit');
    setErrors({});
    let cancelled = false;
    setLoLoading(true);
    Cpg_egy_dentallostopportunitiesService.getAll({
      select: [
        'cpg_egy_dentallostopportunityid',
        'cpg_type',
        'cpg_status',
        'cpg_dentistscomment',
        'cpg_dentalauditcomment',
        '_cpg_clv_value',
        '_cpg_ttp_value',
        'cpg_clvfinalprice',
        'cpg_ttpfinalprice',
      ],
      filter: `_cpg_patient_value eq '${record.cpg_egy_dentalauditnotesid}'`,
    }).then((res) => {
      if (cancelled) return;
      const rows: LoRow[] = res.success
        ? res.data.map((lo: Cpg_egy_dentallostopportunities) => ({
            key: lo.cpg_egy_dentallostopportunityid,
            id: lo.cpg_egy_dentallostopportunityid,
            isNew: false,
            type: (lo.cpg_type as unknown as number) ?? LO_TYPE_TTP,
            status: (lo.cpg_status as unknown as number) ?? LO_STATUS_PENDING,
            dentistComment: lo.cpg_dentistscomment || '',
            auditComment: lo.cpg_dentalauditcomment || '',
            clv: lookupOption(lo, '_cpg_clv_value'),
            ttp: lookupOption(lo, '_cpg_ttp_value'),
            clvPrice: lo.cpg_clvfinalprice ?? undefined,
            ttpPrice: lo.cpg_ttpfinalprice ?? undefined,
          }))
        : [];
      setLoRows(rows);
      setDeletedLoIds([]);
      setLoLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [record]);

  // Fallback for CLV/TTP options that came back without a FormattedValue name (lookupOption left
  // the id as the label): fetch their service names directly.
  useEffect(() => {
    if (!loRows.some((r) => (r.clv && r.clv.label === r.clv.id) || (r.ttp && r.ttp.label === r.ttp.id))) return;
    let cancelled = false;
    (async () => {
      const clvIds = Array.from(new Set(loRows.filter((r) => r.clv && r.clv.label === r.clv.id).map((r) => r.clv!.id)));
      const ttpIds = Array.from(new Set(loRows.filter((r) => r.ttp && r.ttp.label === r.ttp.id).map((r) => r.ttp!.id)));
      const [clvResults, ttpResults] = await Promise.all([
        Promise.all(clvIds.map((id) => Cpg_egy_clvdentalsService.get(id, { select: ['cpg_egy_clvdentalid', 'cpg_clvservicename'] }))),
        Promise.all(ttpIds.map((id) => Cpg_egy_ttp_dentalsService.get(id, { select: ['cpg_egy_ttp_dentalid', 'cpg_ttpservicename'] }))),
      ]);
      if (cancelled) return;
      const clvNameById = new Map(clvResults.filter((r) => r.success).map((r) => [r.data.cpg_egy_clvdentalid, r.data.cpg_clvservicename]));
      const ttpNameById = new Map(ttpResults.filter((r) => r.success).map((r) => [r.data.cpg_egy_ttp_dentalid, r.data.cpg_ttpservicename]));
      setLoRows((prev) =>
        prev.map((r) => ({
          ...r,
          clv: r.clv && clvNameById.has(r.clv.id) ? { ...r.clv, label: clvNameById.get(r.clv.id)! } : r.clv,
          ttp: r.ttp && ttpNameById.has(r.ttp.id) ? { ...r.ttp, label: ttpNameById.get(r.ttp.id)! } : r.ttp,
        })),
      );
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loRows.length]);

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

  const [auditorName, setAuditorName] = useState<string | null>(null);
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
  const tabHasErr = (prefix: string) => Object.keys(errors).some((k) => (prefix ? k.startsWith(prefix) : !k.includes(':')));

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    clearErrors([key]);
  }

  function addLoRow() {
    setLoRows((prev) => [
      ...prev,
      { key: `new-${Date.now()}-${prev.length}`, isNew: true, type: LO_TYPE_TTP, status: LO_STATUS_PENDING, dentistComment: '', auditComment: '', clv: null, ttp: null },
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
    setLoRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    clearErrors(Object.keys(patch).map((field) => `lo:${key}:${field}`));
  }

  // Collects every failing field at once so they can all be highlighted; returns the message for
  // the first one (Audit Record fields first, then Lost Opportunities).
  function validate(): string | null {
    const next: Record<string, string> = {};
    if (!form.doctor) next.doctor = 'Doctor Name is required';
    if (!form.reviewedDr.trim()) next.reviewedDr = 'Reviewed Dr. is required';
    else if (form.reviewedDr.length > MAX_REVIEWED_DR_LEN) next.reviewedDr = `Reviewed Dr.: maximum allowed length is ${MAX_REVIEWED_DR_LEN} characters (current: ${form.reviewedDr.length})`;
    if (form.auditNotes.length > MAX_TEXT_LEN) next.auditNotes = `Audit Notes: maximum allowed length is ${MAX_TEXT_LEN} characters (current: ${form.auditNotes.length})`;
    for (const row of loRows) {
      const field = row.type === LO_TYPE_CLV ? 'clv' : 'ttp';
      if (!row[field]) next[`lo:${row.key}:${field}`] = 'CLV / TTP is required for all Lost Opportunity rows';
    }
    setErrors(next);
    const keys = Object.keys(next);
    if (!keys.length) return null;
    const first = keys.find((k) => !k.includes(':')) ?? keys[0];
    setTab(first.startsWith('lo:') ? 'lo' : 'audit');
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
      const body: Partial<Omit<Cpg_egy_dentalauditnotesesBase, 'cpg_egy_dentalauditnotesid'>> = {
        cpg_revieweddr: form.reviewedDr || undefined,
        cpg_documentationcompliance: form.documentationCompliance ?? undefined,
        cpg_ttpcompliance: form.ttpCompliance ?? undefined,
        cpg_calltoaction: form.callToAction ? (parseInt(form.callToAction, 10) as never) : undefined,
        cpg_auditnotes: form.auditNotes || undefined,
        cpg_auditdate: new Date().toISOString().substring(0, 10),
      };
      if (form.doctor) body['cpg_DoctorName@odata.bind'] = `/systemusers(${form.doctor.id})`;

      const rid = record.cpg_egy_dentalauditnotesid;
      const patchResult = await Cpg_egy_dentalauditnotesesService.update(rid, body);
      if (!patchResult.success) throw new Error(patchResult.error?.message ?? 'Save failed');

      await Promise.all(deletedLoIds.map((id) => Cpg_egy_dentallostopportunitiesService.delete(id)));

      await Promise.all(
        loRows.map((row) => {
          const loBody: Record<string, unknown> = {
            cpg_type: row.type,
            cpg_status: row.status,
            cpg_dentistscomment: row.dentistComment || null,
            cpg_dentalauditcomment: row.auditComment || null,
          };
          if (row.type === LO_TYPE_CLV && row.clv) {
            loBody['cpg_CLV@odata.bind'] = `/cpg_egy_clvdentals(${row.clv.id})`;
            loBody.cpg_clvfinalprice = row.clvPrice ?? null;
          }
          if (row.type === LO_TYPE_TTP && row.ttp) {
            loBody['cpg_TTP@odata.bind'] = `/cpg_egy_ttp_dentals(${row.ttp.id})`;
            loBody.cpg_ttpfinalprice = row.ttpPrice ?? null;
          }
          if (row.isNew) {
            loBody['cpg_Patient@odata.bind'] = `/cpg_egy_dentalauditnoteses(${rid})`;
            loBody.cpg_name = `${record.cpg_patientname} — Lost Opportunity`;
            loBody.statecode = 0;
            return Cpg_egy_dentallostopportunitiesService.create(loBody as never);
          }
          return Cpg_egy_dentallostopportunitiesService.update(row.id!, loBody as never);
        }),
      );

      const fresh = await Cpg_egy_dentalauditnotesesService.get(rid);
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
      const rid = record.cpg_egy_dentalauditnotesid;
      const result = await Cpg_egy_dentalauditnotesesService.update(rid, { statecode: 1, statuscode: 2 });
      if (!result.success) throw new Error(result.error?.message ?? 'Deactivation failed');
      toast('Deactivated', 'Record deactivated successfully.', 'success');
      onDeactivated(rid);
    } catch (err) {
      toast('Deactivation failed', err instanceof Error ? err.message : 'Unknown error', 'alert');
    } finally {
      setDeactivating(false);
    }
  }

  return (
    <div className="oa-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {confirmDialog}
      <div className="oa-modal">
        <div className="oa-mhd">
          <div>
            <div className="oa-mht">{isAudited ? 'Edit Dental Audit' : 'New Dental Audit'}</div>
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
          <div><div className="oa-vbl">Examination Date</div><div className="oa-vbv mo">{formatClockDate(record.cpg_date)}</div></div>
          <div><div className="oa-vbl">Doctor (Dot Care)</div><div className="oa-vbv">{record.cpg_doctornamedotcare || '–'}</div></div>
          <div><div className="oa-vbl">Specialty</div><div className="oa-vbv">{record.cpg_specialty || '–'}</div></div>
          <div><div className="oa-vbl">Account</div><div className="oa-vbv">{record.cpg_account || '–'}</div></div>
          <div><div className="oa-vbl">Sub-Account</div><div className="oa-vbv">{record.cpg_subaccount || '–'}</div></div>
          <div><div className="oa-vbl">Payment Type</div><div className="oa-vbv">{record.cpg_paymenttype || '–'}</div></div>
          <div><div className="oa-vbl">Business Unit</div><div className="oa-vbv">{record.cpg_bu || '–'}</div></div>
          <div><div className="oa-vbl">Follow Up</div><div className="oa-vbv">{record.cpg_followup || '–'}</div></div>
          <div><div className="oa-vbl">Visit ID</div><div className="oa-vbv mo">{record.cpg_visitid ?? '–'}</div></div>
        </div>

        <div className="oa-mts">
          <button className={`oa-mt${tab === 'audit' ? ' active' : ''}${tabHasErr('') ? ' has-err' : ''}`} onClick={() => setTab('audit')}>Audit Record</button>
          <button className={`oa-mt${tab === 'lo' ? ' active' : ''}${tabHasErr('lo:') ? ' has-err' : ''}`} onClick={() => setTab('lo')}>
            Lost Opportunities <span className="oa-tc">{loRows.length}</span>
          </button>
        </div>

        <div className="oa-mbody">
          {tab === 'audit' && (
            <div className="oa-tp active">
              <div className="oa-fs">
                <div className="oa-fst">Doctor &amp; Auditor Information</div>
                <div className="oa-fg2">
                  <div className={`oa-fg${inv('doctor')}`}>
                    <label className="oa-fl">Doctor Name <span className="req">* Required</span></label>
                    <SearchableSelect value={form.doctor} onChange={(v) => setField('doctor', v)} search={searchDoctors} placeholder="Search doctor…" />
                    {errors.doctor && <div className="oa-fc-err">{errors.doctor}</div>}
                  </div>
                  <div className={`oa-fg${inv('reviewedDr')}`}>
                    <label className="oa-fl">Reviewed Dr. <span className="req">* Required</span> <span className="oa-fl-hint">({form.reviewedDr.length}/{MAX_REVIEWED_DR_LEN})</span></label>
                    <input className="oa-fc" value={form.reviewedDr} onChange={(e) => setField('reviewedDr', e.target.value)} />
                    {errors.reviewedDr && <div className="oa-fc-err">{errors.reviewedDr}</div>}
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Compliance &amp; Action</div>
                <div className="oa-fg3">
                  <div className="oa-fg">
                    <label className="oa-fl">Documentation Compliance</label>
                    <select className="oa-fc" value={ynValue(form.documentationCompliance)} onChange={(e) => setField('documentationCompliance', parseYn(e.target.value))}>
                      <option value="">-- Select --</option>
                      {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">TTP Compliance</label>
                    <select className="oa-fc" value={ynValue(form.ttpCompliance)} onChange={(e) => setField('ttpCompliance', parseYn(e.target.value))}>
                      <option value="">-- Select --</option>
                      {YES_NO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="oa-fg">
                    <label className="oa-fl">Call to Action</label>
                    <select className="oa-fc" value={form.callToAction} onChange={(e) => setField('callToAction', e.target.value)}>
                      <option value="">-- Select --</option>
                      {enumToOptions(Cpg_egy_dentalauditnotesescpg_calltoaction).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="oa-fs">
                <div className="oa-fst">Audit Notes</div>
                <div className="oa-fg3">
                  <div className={`oa-fg s3${inv('auditNotes')}`}>
                    <textarea className="oa-fc" rows={4} value={form.auditNotes} onChange={(e) => setField('auditNotes', e.target.value)} />
                    {errors.auditNotes && <div className="oa-fc-err">{errors.auditNotes}</div>}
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
                        <th>CLV / TTP <span style={{ color: 'var(--danger)' }}>*</span></th>
                        <th>Status</th>
                        <th>Dentist Comment</th>
                        <th>Audit Comment</th>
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
                                onChange={(e) => updateLoRow(row.key, { type: parseInt(e.target.value, 10), clv: null, ttp: null })}
                              >
                                <option value={LO_TYPE_TTP}>TTP</option>
                                <option value={LO_TYPE_CLV}>CLV</option>
                              </select>
                            </td>
                            <td className={inv(`lo:${row.key}:${isCLV ? 'clv' : 'ttp'}`)} style={{ minWidth: 200 }}>
                              {isCLV ? (
                                <SearchableSelect
                                  value={row.clv}
                                  onChange={(v) => {
                                    updateLoRow(row.key, { clv: v, clvPrice: undefined });
                                    if (v) fetchEgyClvPrice(v.id).then((price) => updateLoRow(row.key, { clvPrice: price }));
                                  }}
                                  placeholder="Search CLV…"
                                  search={searchEgyClv}
                                />
                              ) : (
                                <SearchableSelect
                                  value={row.ttp}
                                  onChange={(v) => {
                                    updateLoRow(row.key, { ttp: v, ttpPrice: undefined });
                                    if (v) fetchEgyTtpPrice(v.id).then((price) => updateLoRow(row.key, { ttpPrice: price }));
                                  }}
                                  placeholder="Search TTP…"
                                  search={searchEgyTtp}
                                />
                              )}
                            </td>
                            <td style={{ minWidth: 130 }}>
                              <select className="oa-fc" value={row.status} onChange={(e) => updateLoRow(row.key, { status: parseInt(e.target.value, 10) })}>
                                {enumToOptions(Cpg_egy_dentallostopportunitiescpg_status).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                            </td>
                            <td style={{ minWidth: 160 }}>
                              <textarea className="oa-fc" maxLength={MAX_TEXT_LEN} value={row.dentistComment} onChange={(e) => updateLoRow(row.key, { dentistComment: e.target.value })} />
                            </td>
                            <td style={{ minWidth: 160 }}>
                              <textarea className="oa-fc" maxLength={MAX_TEXT_LEN} value={row.auditComment} onChange={(e) => updateLoRow(row.key, { auditComment: e.target.value })} />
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
        </div>

        <div className="oa-mft">
          <span className="oa-sm"></span>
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
