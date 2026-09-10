import { useMemo, useState } from 'react';
import { Cpg_egy_lostopportunitiesService } from '../../generated/services/Cpg_egy_lostopportunitiesService';
import type { Cpg_egy_lostopportunities } from '../../generated/models/Cpg_egy_lostopportunitiesModel';
import { useEntityList } from '../../hooks/useEntityList';
import { DataTable, type DataTableColumn } from '../tables/DataTable';
import { ListPageHeader } from '../tables/ListPageHeader';
import { formatText, formatNumber } from '../../utils/format';

function StatusBadge({ status }: { status?: string }) {
  const cls = status === 'Approved' ? 'b-approved' : status === 'Rejected' ? 'b-changes' : 'b-submitted';
  return <span className={`badge ${cls}`}>{status ?? '—'}</span>;
}

const columns: DataTableColumn<Cpg_egy_lostopportunities>[] = [
  { key: 'name', header: 'Opportunity', render: (r) => formatText(r.cpg_name) },
  { key: 'patient', header: 'Patient', render: (r) => formatText(r.cpg_patientname) },
  { key: 'type', header: 'Type', render: (r) => formatText(r.cpg_typename) },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.cpg_statusname} /> },
  { key: 'clv', header: 'CLV', render: (r) => formatText(r.cpg_clvname) },
  { key: 'cmp', header: 'CMP', render: (r) => formatText(r.cpg_cmpname) },
  { key: 'price', header: 'Price', render: (r) => formatNumber(r.cpg_price ?? r.cpg_clvprice) },
  { key: 'medicalComment', header: 'Medical Audit Comment', render: (r) => formatText(r.cpg_medicalauditcomment) },
  { key: 'physicianComment', header: "Physician's Comment", render: (r) => formatText(r.cpg_physicianscomment) },
];

export function EgyLostOpportunitiesList() {
  const { rows, loading, error, reload } = useEntityList(() =>
    Cpg_egy_lostopportunitiesService.getAll({ orderBy: ['createdon desc'], top: 200 }),
  );
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.cpg_name, r.cpg_patientname, r.cpg_clvname, r.cpg_cmpname, r.cpg_medicalauditcomment]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q)),
    );
  }, [rows, search]);

  return (
    <div>
      <ListPageHeader
        breadcrumb="Medical OPD / EGY"
        title="EGY Lost Opportunities"
        subtitle="Lost CLV/CMP opportunities linked to patients, awaiting or under review."
        count={filtered.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={reload}
        refreshing={loading}
      />
      <div className="page-body">
        <DataTable
          columns={columns}
          rows={filtered}
          keyField={(r) => r.cpg_egy_lostopportunityid}
          loading={loading}
          error={error}
          emptyMessage="No lost opportunities match your search."
        />
      </div>
    </div>
  );
}
