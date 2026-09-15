import { Loader } from '../common/Loader';

interface ListPageHeaderProps {
  breadcrumb: string;
  title: string;
  subtitle: string;
  count: number;
  search: string;
  onSearchChange: (value: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
}

export function ListPageHeader({
  breadcrumb,
  title,
  subtitle,
  count,
  search,
  onSearchChange,
  onRefresh,
  refreshing,
}: ListPageHeaderProps) {
  return (
    <div className="page-header">
      <div className="breadcrumb">{breadcrumb}</div>
      <div className="header-row">
        <div>
          <div className="page-title">
            {title} <span className="list-count-badge">{count}</span>
          </div>
          <div className="page-subtitle">{subtitle}</div>
        </div>
        <div className="header-actions">
          <input
            className="field-input list-search-input"
            type="text"
            placeholder="Search…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <button className="btn btn-outline" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? <Loader inline size="small" label="Refreshing…" /> : 'Refresh'}
          </button>
        </div>
      </div>
    </div>
  );
}
