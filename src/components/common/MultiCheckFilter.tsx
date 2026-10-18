import { useEffect, useRef, useState } from 'react';

export interface MultiCheckOption {
  value: string;
  label: string;
}

interface MultiCheckFilterProps {
  options: MultiCheckOption[];
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  placeholder: string;
  disabled?: boolean;
  loading?: boolean;
}

export function MultiCheckFilter({ options, selected, onChange, placeholder, disabled, loading }: MultiCheckFilterProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  function toggle(value: string) {
    const next = new Set(selected);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    onChange(next);
  }

  const label = selected.size === 0 ? placeholder : selected.size === 1 ? (options.find((o) => selected.has(o.value))?.label ?? placeholder) : `${selected.size} selected`;
  const filtered = query ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase())) : options;

  return (
    <div className={`oa-ms${open ? ' open' : ''}${disabled ? ' disabled' : ''}`} ref={rootRef}>
      <div className="oa-ms-trig" onClick={() => !disabled && setOpen((o) => !o)}>
        <span className="oa-ms-val">{label}</span>
        <span className="oa-ms-arr" />
      </div>
      {open && !disabled && (
        <div className="oa-ms-menu">
          <div className="oa-ms-srch-wrap">
            <input className="oa-ms-srch" autoFocus placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="oa-ms-list">
            {filtered.length === 0 && <div style={{ padding: 15, textAlign: 'center', fontSize: 11, color: 'var(--muted)' }}>{loading ? 'Loading…' : 'No options'}</div>}
            {filtered.map((opt) => (
              <div key={opt.value} className={`oa-mso${selected.has(opt.value) ? ' chk' : ''}`} onClick={() => toggle(opt.value)}>
                <input type="checkbox" readOnly checked={selected.has(opt.value)} />
                <label>{opt.label}</label>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
