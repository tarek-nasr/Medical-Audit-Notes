import { useEffect, useRef, useState } from 'react';

export interface SelectOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  value: SelectOption | null;
  onChange: (option: SelectOption | null) => void;
  search: (query: string) => Promise<SelectOption[]> | SelectOption[];
  placeholder: string;
  disabled?: boolean;
}

function initials(label: string): string {
  return label
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function SearchableSelect({ value, onChange, search, placeholder, disabled }: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const result = await search(query);
      setOptions(result);
      setLoading(false);
    }, 200);
    return () => clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  function select(option: SelectOption | null) {
    onChange(option);
    setOpen(false);
    setQuery('');
  }

  return (
    <div className={`oa-lu${open ? ' open' : ''}${value ? ' has-val' : ''}`} ref={rootRef}>
      <div
        className="oa-lu-trig"
        onClick={() => {
          if (disabled) return;
          setOpen((o) => !o);
        }}
      >
        <span className={`oa-lu-val${value ? '' : ' placeholder'}`}>{value ? value.label : placeholder}</span>
        {value && !disabled && (
          <span
            className="oa-lu-clear"
            onClick={(e) => {
              e.stopPropagation();
              select(null);
            }}
          >
            ✕
          </span>
        )}
        <span className="oa-lu-arr" />
      </div>
      {open && (
        <div className="oa-lu-menu">
          <div className="oa-lu-srch-wrap">
            <input
              className="oa-lu-srch"
              autoFocus
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="oa-lu-list">
            {loading && <div className="oa-lu-empty">Searching…</div>}
            {!loading && options.length === 0 && <div className="oa-lu-empty">No results found</div>}
            {!loading &&
              options.map((opt) => (
                <div key={opt.id} className={`oa-lu-item${value?.id === opt.id ? ' selected' : ''}`} onClick={() => select(opt)}>
                  <div className="oa-lu-av">{initials(opt.label)}</div>
                  <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                    <div>{opt.label}</div>
                    {opt.sublabel && <div style={{ fontSize: 10, color: 'var(--muted)', fontWeight: 400 }}>{opt.sublabel}</div>}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
