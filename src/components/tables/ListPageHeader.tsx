import type { ReactNode } from 'react';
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
  /** Extra filter controls rendered inline with the search box, before it. */
  filters?: ReactNode;
  /** When given, an always-visible Reset button sits between the search box and Refresh. */
  onReset?: () => void;
  /** Extra buttons rendered after Refresh, e.g. an export action. */
  actions?: ReactNode;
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
  filters,
  onReset,
  actions,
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
          {filters}
          <input
            className="field-input list-search-input"
            type="text"
            placeholder="Search…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {onReset && (
            <button className="header-filter-reset" onClick={onReset}>
              ✕ Reset
            </button>
          )}
          <button className="btn btn-outline" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? <Loader inline size="small" label="Refreshing…" /> : 'Refresh'}
          </button>
          {actions}
        </div>
      </div>
    </div>
  );
}
