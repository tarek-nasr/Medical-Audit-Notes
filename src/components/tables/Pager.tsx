interface PagerProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export function Pager({ page, totalPages, onChange }: PagerProps) {
  if (totalPages <= 1) return null;
  return (
    <div className="oa-pg-bar">
      <button className="oa-pg-btn" disabled={page === 1} onClick={() => onChange(1)}>«</button>
      <button className="oa-pg-btn" disabled={page === 1} onClick={() => onChange(page - 1)}>‹</button>
      <div className="oa-pg-info">Page {page} of {totalPages}</div>
      <button className="oa-pg-btn" disabled={page === totalPages} onClick={() => onChange(page + 1)}>›</button>
      <button className="oa-pg-btn" disabled={page === totalPages} onClick={() => onChange(totalPages)}>»</button>
    </div>
  );
}
