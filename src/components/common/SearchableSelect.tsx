import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption {
  id: string;
  label: string;
  sublabel?: string;
  /** Extra values (e.g. Title, Business Unit) shown only once the row is expanded via its chevron. */
  details?: string[];
}

interface SearchableSelectProps {
  value: SelectOption | null;
  onChange: (option: SelectOption | null) => void;
  search: (query: string) => Promise<SelectOption[]> | SelectOption[];
  placeholder: string;
  disabled?: boolean;
}

// Matches .oa-lu-list's max-height; the search box above the list takes roughly SEARCH_H.
const LIST_MAX_H = 220;
const SEARCH_H = 50;
const GAP = 6;
const EDGE = 8;

interface MenuRect {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  listMaxHeight: number;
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [menuRect, setMenuRect] = useState<MenuRect | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (rootRef.current && !rootRef.current.contains(target) && menuRef.current && !menuRef.current.contains(target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  // The menu is portaled to <body> (position: fixed) so it always floats above the field's
  // container instead of being clipped by an ancestor's overflow — e.g. the Lost Opportunities
  // / Overuses grid, whose horizontal-scroll wrapper otherwise cut the dropdown off.
  // It opens downward unless the field sits too close to the bottom of the window, in which case
  // it flips upward; either way the list shrinks to the space available so it never runs off-screen.
  // The direction is picked once per opening (so the menu never flips mid-scroll), the first
  // placement happens before paint (no frame at a stale spot), and scroll/resize updates are
  // batched to one per animation frame.
  useLayoutEffect(() => {
    if (!open) return;
    let openUp: boolean | null = null;
    let frame = 0;
    function updateRect() {
      if (!rootRef.current) return;
      const r = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - r.bottom - GAP - EDGE;
      const spaceAbove = r.top - GAP - EDGE;
      if (openUp === null) openUp = spaceBelow < SEARCH_H + LIST_MAX_H && spaceAbove > spaceBelow;
      const space = openUp ? spaceAbove : spaceBelow;
      const listMaxHeight = Math.max(80, Math.min(LIST_MAX_H, space - SEARCH_H));
      setMenuRect(
        openUp
          ? { bottom: window.innerHeight - r.top + GAP, left: r.left, width: r.width, listMaxHeight }
          : { top: r.bottom + GAP, left: r.left, width: r.width, listMaxHeight },
      );
    }
    function scheduleUpdate() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateRect);
    }
    updateRect();
    window.addEventListener('scroll', scheduleUpdate, true);
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate, true);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [open]);

  // Opening runs the search straight away; only typing is debounced. The previous options stay
  // on screen while a new search runs, so the menu doesn't collapse to "Searching…" and jump.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(
      async () => {
        const result = await search(query);
        if (cancelled) return;
        setOptions(result);
        setExpandedId(null);
        setLoading(false);
      },
      query ? 200 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(debounceRef.current);
    };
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
      {open &&
        menuRect &&
        createPortal(
          <div
            className="oa-lu-menu"
            ref={menuRef}
            // 'auto' on the unused edge overrides .oa-lu-menu's stylesheet `top`, which would otherwise win over `bottom`.
            style={{ position: 'fixed', top: menuRect.top ?? 'auto', bottom: menuRect.bottom ?? 'auto', left: menuRect.left, width: menuRect.width, zIndex: 1500 }}
          >
            <div className="oa-lu-srch-wrap">
              <input
                className="oa-lu-srch"
                // Focus without letting the browser scroll the form to "reveal" the input.
                ref={(el) => el?.focus({ preventScroll: true })}
                placeholder="Search…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="oa-lu-list" style={{ maxHeight: menuRect.listMaxHeight }}>
              {loading && options.length === 0 && <div className="oa-lu-empty">Searching…</div>}
              {!loading && options.length === 0 && <div className="oa-lu-empty">No results found</div>}
              {options.map((opt) => {
                  const expanded = expandedId === opt.id;
                  return (
                    <div key={opt.id} className={`oa-lu-item${value?.id === opt.id ? ' selected' : ''}`} style={{ display: 'block' }}>
                      <div style={{ display: 'flex', alignItems: 'center' }} onClick={() => select(opt)}>
                        <div className="oa-lu-av">{initials(opt.label)}</div>
                        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                          <div>{opt.label}</div>
                          {opt.sublabel && <div style={{ fontSize: 10, color: 'var(--muted)', fontWeight: 400 }}>{opt.sublabel}</div>}
                        </div>
                        {!!opt.details?.length && (
                          <span
                            className="oa-lu-chevron"
                            style={{ padding: '4px 8px', color: 'var(--muted)', fontSize: 11, cursor: 'pointer' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedId(expanded ? null : opt.id);
                            }}
                          >
                            {expanded ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                      {expanded && !!opt.details?.length && (
                        <div style={{ padding: '4px 10px 8px 40px', lineHeight: 1.5 }}>
                          {opt.details.map((d, i) => (
                            <div key={i} style={{ fontSize: 11, color: 'var(--muted)' }}>
                              {d}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
