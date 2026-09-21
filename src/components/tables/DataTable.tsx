import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Loader } from '../common/Loader';
import { TopScrollBar } from '../common/TopScrollBar';
import { Pager } from './Pager';
import '../../styles/opd-audit.css';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  width?: string;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  keyField: (row: T) => string;
  loading: boolean;
  error: string | null;
  emptyMessage?: string;
  pageSizeOptions?: number[];
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function DataTable<T>({ columns, rows, keyField, loading, error, emptyMessage, pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS }: DataTableProps<T>) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pageSizeOptions[1] ?? pageSizeOptions[0] ?? 25);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  // Jump back to page 1 whenever the caller hands us a different result set (a new search
  // term, a changed filter, a reload) — otherwise the view could silently land on a page that
  // no longer has any rows.
  useEffect(() => {
    setPage(1);
  }, [rows]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = useMemo(() => rows.slice((currentPage - 1) * pageSize, currentPage * pageSize), [rows, currentPage, pageSize]);

  if (loading) {
    return <Loader label="Loading records…" />;
  }

  if (error) {
    return (
      <div className="alert-banner ab-warn">
        <span>⚠️</span>
        <span>{error}</span>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6" />
          </svg>
        </div>
        <div className="empty-title">No records found</div>
        <div className="empty-sub">{emptyMessage ?? 'No data is available for this view yet.'}</div>
      </div>
    );
  }

  return (
    <div>
      <TopScrollBar targetRef={tableWrapRef} />
      <div className="data-table-wrap" ref={tableWrapRef}>
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} style={col.width ? { width: col.width } : undefined}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={keyField(row)}>
                {columns.map((col) => (
                  <td key={col.key}>{col.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="oa-rows-pp">
          <label className="oa-f-lbl">Rows per page:</label>
          <select
            className="oa-sel"
            value={pageSize}
            onChange={(e) => {
              setPageSize(parseInt(e.target.value, 10));
              setPage(1);
            }}
            style={{ width: 74 }}
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <Pager page={currentPage} totalPages={totalPages} onChange={setPage} />
      </div>
    </div>
  );
}
