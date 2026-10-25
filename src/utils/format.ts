export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatText(value?: string | null): string {
  return value && value.trim().length > 0 ? value : '—';
}

export function formatNumber(value?: number | null): string {
  return typeof value === 'number' ? value.toLocaleString() : '—';
}

// For clock-time columns (see utils/dates.ts): shows the stored value's own date, unconverted.
export function formatClockDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
