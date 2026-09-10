import { useMemo, useState } from 'react';
import { Cpg_egy_medicationauditnotesService } from '../../generated/services/Cpg_egy_medicationauditnotesService';
import type { Cpg_egy_medicationauditnotes } from '../../generated/models/Cpg_egy_medicationauditnotesModel';
import { useEntityList } from '../../hooks/useEntityList';
import { MultiCheckFilter } from '../common/MultiCheckFilter';
import { Pager } from '../tables/Pager';
import { EgyOpdAuditModal } from './EgyOpdAuditModal';
import { formatDate } from '../../utils/format';
import '../../styles/opd-audit.css';

const BASE_FILTER = "cpg_diagnosis2 ne null and cpg_diagnosis2 ne '' and statecode eq 0";

type SortKey = 'cpg_patientname' | 'cpg_filenumberpatientid' | 'cpg_date' | 'auditStatus';

function isAudited(r: Cpg_egy_medicationauditnotes): boolean {
  return !!(r.cpg_auditdate || (r.cpg_filereviewed && r.cpg_filereviewed.includes('Yes')));
}

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

const SORT_ACCESSORS: Record<SortKey, (r: Cpg_egy_medicationauditnotes) => string> = {
  cpg_patientname: (r) => r.cpg_patientname || '',
  cpg_filenumberpatientid: (r) => r.cpg_filenumberpatientid || '',
  cpg_date: (r) => r.cpg_date || '',
  auditStatus: (r) => (isAudited(r) ? '1' : '0'),
};

export function EgyOpdList() {
  const { rows, loading, error, reload } = useEntityList(() =>
    Cpg_egy_medicationauditnotesService.getAll({ filter: BASE_FILTER, orderBy: ['cpg_date desc'], top: 5000 }),
  );

  const [search, setSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [auditorFilter, setAuditorFilter] = useState('');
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

  const today = new Date().toISOString().split('T')[0];

  const options = useMemo(() => {
    const paymentTypes = new Set<string>();
    const owners = new Map<string, string>();
    const auditors = new Map<string, string>();
    const specialtySet = new Set<string>();
    const doctorSet = new Set<string>();
    const accountSet = new Set<string>();
    const diagnosisMap = new Map<string, string>();
    const businessUnitMap = new Map<string, string>();

    rows.forEach((r) => {
      if (r.cpg_paymenttype) paymentTypes.add(r.cpg_paymenttype);
      if (r.cpg_specialtydotcare) specialtySet.add(r.cpg_specialtydotcare);
      if (r.cpg_accounts) accountSet.add(r.cpg_accounts);
      if (r.cpg_doctornamedotcare) doctorSet.add(r.cpg_doctornamedotcare.trim());
      if (r.ownerid && r.owneridname) owners.set(r.ownerid, r.owneridname);
      if (r._cpg_auditorname_value && r.cpg_auditornamename) auditors.set(r._cpg_auditorname_value, r.cpg_auditornamename);
      if (r._cpg_businessunit_value) businessUnitMap.set(r._cpg_businessunit_value, r.cpg_businessunitname || r._cpg_businessunit_value);
      if (r.cpg_diagnosis2) {
        r.cpg_diagnosis2.split(',').forEach((seg) => {
          const code = seg.trim();
          if (code && !diagnosisMap.has(code)) {
            const parts = code.split(' - ');
            const label = parts.length > 1 ? `${parts[0].trim()} — ${parts.slice(1).join(' - ').trim()}` : code;
            diagnosisMap.set(code, label);
          }
        });
      }
    });

    return {
      paymentTypes: Array.from(paymentTypes).sort(),
      owners: Array.from(owners.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
      auditors: Array.from(auditors.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
      specialties: Array.from(specialtySet).sort().map((v) => ({ value: v, label: v })),
      doctors: Array.from(doctorSet).sort().map((v) => ({ value: v, label: v })),
      accounts: Array.from(accountSet).sort().map((v) => ({ value: v, label: v })),
      diagnoses: Array.from(diagnosisMap.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([value, label]) => ({ value, label })),
      businessUnits: Array.from(businessUnitMap.entries()).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let audited = 0;
    let pending = 0;
    const result = rows.filter((r) => {
      const matchesSearch =
        !q ||
        [r.cpg_patientname, r.cpg_mobilenumber, r.cpg_doctornamedotcare, r.cpg_specialtydotcare, r.cpg_diagnosis2, r.cpg_accounts]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const audit = isAudited(r);
      const matchesAudit = !auditStatusFilter || (auditStatusFilter === 'yes' ? audit : !audit);
      const matchesPayment = !paymentTypeFilter || r.cpg_paymenttype === paymentTypeFilter;
      const matchesOwner = !ownerFilter || r.ownerid === ownerFilter;
      const matchesAuditor = !auditorFilter || r._cpg_auditorname_value === auditorFilter;
      const matchesSpecialty = specialties.size === 0 || specialties.has(r.cpg_specialtydotcare || '');
      const matchesDoctor = doctors.size === 0 || (!!r.cpg_doctornamedotcare && doctors.has(r.cpg_doctornamedotcare.trim()));
      const matchesAccount = accounts.size === 0 || accounts.has(r.cpg_accounts || '');
      const matchesDiagnosis = diagnoses.size === 0 || Array.from(diagnoses).some((code) => r.cpg_diagnosis2?.includes(code));
      const matchesBusinessUnit = businessUnits.size === 0 || businessUnits.has(r._cpg_businessunit_value || '');
      const matchesExamDate = !(examDateFrom || examDateTo) || (!!r.cpg_date && dateInRange(r.cpg_date.substring(0, 10), examDateFrom, examDateTo));
      const matchesAuditDate = !(auditDateFrom || auditDateTo) || (!!r.cpg_auditdate && dateInRange(r.cpg_auditdate.substring(0, 10), auditDateFrom, auditDateTo));
      const ok =
        matchesSearch &&
        matchesAudit &&
        matchesPayment &&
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
  }, [rows, search, auditStatusFilter, paymentTypeFilter, ownerFilter, auditorFilter, specialties, doctors, accounts, diagnoses, businessUnits, examDateFrom, examDateTo, auditDateFrom, auditDateTo]);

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
    setPaymentTypeFilter('');
    setOwnerFilter('');
    setAuditorFilter('');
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

  const selectedRecord = selectedId ? rows.find((r) => r.cpg_egy_medicationauditnoteid === selectedId) || null : null;

  return (
    <div className="oa-page">
      <div className="oa-card">
        <div className="oa-card-head">
          <span>Filter &amp; Search</span>
          <span className="oa-count-tag">{filtered.rows.length.toLocaleString()} records</span>
          <button className="oa-rst-btn" onClick={resetFilters}>✕ Reset Filters</button>
        </div>
        <div className="oa-filters-grid">
          <div className="oa-f-col srch">
            <label className="oa-f-lbl">Search</label>
            <input className="oa-inp" placeholder="Patient, mobile, doctor, specialty, diagnosis, account…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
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
            <label className="oa-f-lbl">Payment Type</label>
            <select className="oa-sel" value={paymentTypeFilter} onChange={(e) => { setPaymentTypeFilter(e.target.value); setPage(1); }}>
              <option value="">All</option>
              {options.paymentTypes.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Owner</label>
            <select className="oa-sel" value={ownerFilter} onChange={(e) => { setOwnerFilter(e.target.value); setPage(1); }}>
              <option value="">All Owners</option>
              {options.owners.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Auditor Name</label>
            <select className="oa-sel" value={auditorFilter} onChange={(e) => { setAuditorFilter(e.target.value); setPage(1); }}>
              <option value="">All Auditors</option>
              {options.auditors.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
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
            <MultiCheckFilter options={options.specialties} selected={specialties} onChange={(s) => { setSpecialties(s); setPage(1); }} placeholder="All Specialties" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Doctor Name</label>
            <MultiCheckFilter options={options.doctors} selected={doctors} onChange={(s) => { setDoctors(s); setPage(1); }} placeholder="All Doctors" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Account</label>
            <MultiCheckFilter options={options.accounts} selected={accounts} onChange={(s) => { setAccounts(s); setPage(1); }} placeholder="All Accounts" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Diagnosis</label>
            <MultiCheckFilter options={options.diagnoses} selected={diagnoses} onChange={(s) => { setDiagnoses(s); setPage(1); }} placeholder="All Diagnoses" />
          </div>
          <div className="oa-f-col">
            <label className="oa-f-lbl">Business Unit</label>
            <MultiCheckFilter options={options.businessUnits} selected={businessUnits} onChange={(s) => { setBusinessUnits(s); setPage(1); }} placeholder="All Units" />
          </div>
        </div>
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
            <button className="oa-refresh-btn" onClick={reload} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh Data'}</button>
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

        {error && <div className="alert-banner ab-warn"><span>⚠️</span><span>{error}</span></div>}

        {!error && (
          <div className="oa-table-wrap">
            <table className="oa-table">
              <thead>
                <tr>
                  <th className="sortable" onClick={() => toggleSort('cpg_patientname')}>Patient ↕</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_filenumberpatientid')}>File No. ↕</th>
                  <th>Doctor</th>
                  <th>Specialty</th>
                  <th className="sortable" onClick={() => toggleSort('cpg_date')}>Examination Date ↕</th>
                  <th>Account</th>
                  <th>Sub-Account</th>
                  <th>Age / Gender</th>
                  <th>Mobile</th>
                  <th className="sortable" onClick={() => toggleSort('auditStatus')}>Audit Status ↕</th>
                  <th style={{ width: 90, textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={11} style={{ textAlign: 'center', padding: 40, color: 'var(--dim)' }}>Loading records…</td></tr>
                )}
                {!loading && pageRows.length === 0 && (
                  <tr><td colSpan={11} style={{ textAlign: 'center', padding: 40, color: 'var(--dim)' }}>No records found.</td></tr>
                )}
                {!loading &&
                  pageRows.map((r) => {
                    const audited = isAudited(r);
                    return (
                      <tr key={r.cpg_egy_medicationauditnoteid}>
                        <td style={{ fontWeight: 600 }}>{r.cpg_patientname || '–'}</td>
                        <td style={{ fontFamily: 'var(--mono)', color: 'var(--gold-dark)' }}>{r.cpg_filenumberpatientid || '–'}</td>
                        <td>{r.cpg_doctornamedotcare || '–'}</td>
                        <td><span className="oa-badge blue">{r.cpg_specialtydotcare || '–'}</span></td>
                        <td style={{ fontFamily: 'var(--mono)' }}>{formatDate(r.cpg_date)}</td>
                        <td><div className="oa-diag" title={r.cpg_accounts || ''}>{r.cpg_accounts || '–'}</div></td>
                        <td style={{ fontSize: 11, color: 'var(--muted)' }}>{r.cpg_subaccounts || '–'}</td>
                        <td>
                          <div style={{ fontSize: 12 }}>{r.cpg_agerange != null ? `${r.cpg_agerange} yrs` : '–'}</div>
                          <div style={{ fontSize: 10, color: 'var(--muted)' }}>{r.cpg_gendernamename || '–'}</div>
                        </td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>{r.cpg_mobilenumber || '–'}</td>
                        <td>
                          {audited ? <span className="oa-badge green">✓ Audited</span> : <span className="oa-badge gray">⏳ Pending</span>}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button className={`oa-obtn${audited ? ' edit' : ''}`} onClick={() => setSelectedId(r.cpg_egy_medicationauditnoteid)}>
                            {audited ? 'Edit' : 'Audit'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <Pager page={currentPage} totalPages={totalPages} onChange={setPage} />
        </div>
      </div>

      {selectedRecord && (
        <EgyOpdAuditModal
          record={selectedRecord}
          onClose={() => setSelectedId(null)}
          onSaved={() => {
            setSelectedId(null);
            reload();
          }}
          onDeactivated={() => {
            setSelectedId(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
