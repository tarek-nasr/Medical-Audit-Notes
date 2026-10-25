import { useEffect, useMemo, useState } from 'react';
import { Cpg_ksalostopportunitiesService } from '../../dataverse/services';
import type { Cpg_ksalostopportunities } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { Cpg_ksalostopportunitiescpg_type, Cpg_ksalostopportunitiescpg_status } from '../../generated/models/Cpg_ksalostopportunitiesModel';
import { BusinessunitsService } from '../../dataverse/services';
import { useEntityList } from '../../hooks/useEntityList';
import { useRefLists } from '../../hooks/useRefLists';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { enumToOptions } from './enumOptions';
import { formatText, formatNumber, formatClockDate } from '../../utils/format';
import { fetchAllPages } from '../../utils/dataverse';
import { localDateKey } from '../../utils/dates';

function dateInRange(d: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (from && to) return d >= from && d <= to;
  const only = from || to;
  return d === only;
}

function StatusBadge({ status }: { status?: string }) {
  const cls = status === 'Approved' ? 'b-approved' : status === 'Rejected' ? 'b-changes' : 'b-submitted';
  return <span className={`badge ${cls}`}>{status ?? '—'}</span>;
}

// NOTE on "…name" fields: this SDK never resolves OData FormattedValue annotations onto the
// generated "xxxname" companion properties — they're always undefined at runtime, select or no
// select. Choice/optionset values are resolved below via the exported const enum maps instead;
// lookup values are resolved via small client-side joins against the referenced entity's own
// genuine name field.

interface PatientInfo {
  cpg_patientname?: string;
  cpg_filenumber?: string;
  cpg_date?: string;
  cpg_diagnosis2?: string;
  cpg_doctornamedotcare?: string;
  _cpg_specialties_value?: string;
  _cpg_businessunit_value?: string;
}

// KSA OPD's file-number field is cpg_filenumber, not EGY's cpg_filenumberpatientid.
const PATIENT_SELECT = [
  'cpg_patientname',
  'cpg_filenumber',
  'cpg_date',
  'cpg_diagnosis2',
  'cpg_doctornamedotcare',
  '_cpg_specialties_value',
  '_cpg_businessunit_value',
];

// The patient fields come back inline on each row via $expand of the cpg_Patient lookup.
function patientOf(r: Cpg_ksalostopportunities): PatientInfo | undefined {
  return (r as { cpg_Patient?: PatientInfo | null }).cpg_Patient ?? undefined;
}

async function fetchBusinessUnits(): Promise<Map<string, string>> {
  const units = await fetchAllPages((skipToken) =>
    BusinessunitsService.getAll({ select: ['businessunitid', 'name'], filter: 'isdisabled eq false', maxPageSize: 2000, skipToken }),
  );
  return new Map(units.map((u) => [u.businessunitid, u.name]));
}

// KSA's price field is cr18c_clvprice (rollup for CLV rows), not EGY's cpg_clvprice.
const LO_SELECT_FIELDS = [
  'cpg_ksalostopportunityid',
  'cpg_type',
  'cpg_status',
  'cpg_price',
  'cr18c_clvprice',
  'cpg_medicalauditcomment',
  'cpg_physicianscomment',
  '_cpg_clv_value',
  '_cpg_cmp_value',
  '_cpg_patient_value',
  'createdon',
];

// Default view: only opportunities linked to a patient, on active records, newest first.
// _cpg_patient_value is the same lookup name on both EGY and KSA lost-opportunity entities.
const LO_BASE_FILTER = '_cpg_patient_value ne null and statecode eq 0';

export function KsaLostOpportunitiesList() {
  const { rows, loading, error, reload } = useEntityList((skipToken) =>
    Cpg_ksalostopportunitiesService.getAll({ select: LO_SELECT_FIELDS, expand: { cpg_Patient: PATIENT_SELECT }, filter: LO_BASE_FILTER, orderBy: ['createdon desc'], maxPageSize: 5000, skipToken }),
  );
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [buFilter, setBuFilter] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [businessUnitMap, setBusinessUnitMap] = useState<Map<string, string>>(new Map());
  const today = localDateKey();
  const refLists = useRefLists();

  // KSA's CLV/CMP are separate entities from EGY's (cpg_ksaclvs/cpg_cmpksas).
  const clvMap = useMemo(() => new Map(refLists.ksaClvs.map((c) => [c.id, c.label])), [refLists.ksaClvs]);
  const cmpMap = useMemo(() => new Map(refLists.ksaCmps.map((c) => [c.id, c.label])), [refLists.ksaCmps]);
  const specialtyMap = useMemo(() => new Map(refLists.specialties.map((s) => [s.id, s.label])), [refLists.specialties]);

  useEffect(() => {
    let cancelled = false;
    fetchBusinessUnits().then((map) => {
      if (!cancelled) setBusinessUnitMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const columns: DataTableColumn<Cpg_ksalostopportunities>[] = useMemo(
    () => [
      { key: 'patient', header: 'Patient', render: (r) => formatText(patientOf(r)?.cpg_patientname) },
      { key: 'fileNumber', header: 'File Number/Patient ID', render: (r) => formatText(patientOf(r)?.cpg_filenumber) },
      { key: 'date', header: 'Date', render: (r) => formatClockDate(patientOf(r)?.cpg_date) },
      { key: 'diagnosis', header: 'Diagnosis', render: (r) => formatText(patientOf(r)?.cpg_diagnosis2) },
      {
        key: 'specialties',
        header: 'Specialities',
        render: (r) => formatText(specialtyMap.get(patientOf(r)?._cpg_specialties_value || '')),
      },
      { key: 'type', header: 'Type', render: (r) => formatText(r.cpg_type != null ? Cpg_ksalostopportunitiescpg_type[r.cpg_type] : undefined) },
      { key: 'clv', header: 'CLV', render: (r) => formatText(clvMap.get(r._cpg_clv_value || '')) },
      { key: 'price', header: 'Price', render: (r) => formatNumber(r.cpg_price ?? r.cr18c_clvprice) },
      { key: 'cmp', header: 'CMP', render: (r) => formatText(cmpMap.get(r._cpg_cmp_value || '')) },
      {
        key: 'status',
        header: 'Status',
        render: (r) => <StatusBadge status={r.cpg_status != null ? Cpg_ksalostopportunitiescpg_status[r.cpg_status] : undefined} />,
      },
      { key: 'physicianComment', header: "Physician's Comment", render: (r) => formatText(r.cpg_physicianscomment) },
      { key: 'medicalComment', header: 'Medical Audit Comment', render: (r) => formatText(r.cpg_medicalauditcomment) },
      { key: 'doctor', header: 'Doctor Name (Dot Care)', render: (r) => formatText(patientOf(r)?.cpg_doctornamedotcare) },
      {
        key: 'businessUnit',
        header: 'Business Unit',
        render: (r) => formatText(businessUnitMap.get(patientOf(r)?._cpg_businessunit_value || '')),
      },
    ],
    [clvMap, cmpMap, specialtyMap, businessUnitMap],
  );

  // Only the units that actually appear on this page's rows, sorted by name.
  const buOptions = useMemo(() => {
    const ids = new Set(rows.map((r) => patientOf(r)?._cpg_businessunit_value).filter((id): id is string => !!id && businessUnitMap.has(id)));
    return Array.from(ids)
      .map((id) => ({ id, name: businessUnitMap.get(id)! }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, businessUnitMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesSearch =
        !q ||
        [
          patientOf(r)?.cpg_patientname,
          clvMap.get(r._cpg_clv_value || ''),
          cmpMap.get(r._cpg_cmp_value || ''),
          r.cpg_medicalauditcomment,
          r.cpg_physicianscomment,
          patientOf(r)?.cpg_filenumber,
          patientOf(r)?.cpg_diagnosis2,
          patientOf(r)?.cpg_doctornamedotcare,
        ]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
      const matchesType = !typeFilter || String(r.cpg_type) === typeFilter;
      const matchesStatus = !statusFilter || String(r.cpg_status) === statusFilter;
      const matchesBu = !buFilter || patientOf(r)?._cpg_businessunit_value === buFilter;
      const matchesCreated = !(createdFrom || createdTo) || (!!r.createdon && dateInRange(localDateKey(r.createdon), createdFrom, createdTo));
      return matchesSearch && matchesType && matchesStatus && matchesBu && matchesCreated;
    });
  }, [rows, search, typeFilter, statusFilter, buFilter, createdFrom, createdTo, clvMap, cmpMap]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical OPD / KSA"
        title="KSA Lost Opportunities"
        subtitle="Lost CLV/CMP opportunities linked to patients"
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
        onReset={() => {
          setSearch('');
          setTypeFilter('');
          setStatusFilter('');
          setBuFilter('');
          setCreatedFrom('');
          setCreatedTo('');
        }}
        filters={
          <>
            <select className="header-filter-sel" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">All Types</option>
              {enumToOptions(Cpg_ksalostopportunitiescpg_type).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="header-filter-sel" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {enumToOptions(Cpg_ksalostopportunitiescpg_status).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="header-filter-sel" value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
              <option value="">All Units</option>
              {buOptions.map((bu) => <option key={bu.id} value={bu.id}>{bu.name}</option>)}
            </select>
            <input type="date" className="header-filter-date" title="Created from" max={today} value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
            <input type="date" className="header-filter-date" title="Created to" min={createdFrom || undefined} max={today} disabled={!createdFrom} value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
          </>
        }
      />
      <div className="page-body">
        <DataTable
          columns={columns}
          rows={filtered}
          keyField={(r) => r.cpg_ksalostopportunityid}
          loading={loading}
          error={error}
          emptyMessage="No lost opportunities match your search."
        />
      </div>
    </div>
  );
}
