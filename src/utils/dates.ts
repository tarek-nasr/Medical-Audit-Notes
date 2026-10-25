// Two kinds of date columns, filtered differently:
//
// - Clock-time columns (examination, admission and discharge dates). The source systems write
//   the hospital's wall-clock time and Dataverse keeps it as-is (time-zone independent columns,
//   or — for EGY OPD and IPD — a user-local column fed local time as if it were UTC). The stored
//   value's own date part is the real day, so they're compared without any time-zone conversion.
// - Real timestamps (audit date, created on). Stored in UTC, so they're compared in the user's
//   local calendar day, as the model-driven app does: an audit at 01:00 on 21 Oct in Cairo is
//   stored as 20 Oct 22:00Z.

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

// Local "YYYY-MM-DD" of a timestamp (or of now when omitted).
export function localDateKey(value: string | Date = new Date()): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// "YYYY-MM-DD" of a clock-time column's stored value.
export function clockDateKey(value: string): string {
  return value.substring(0, 10);
}

// OData clause matching every record whose timestamp falls on a local day from `fromDay` to
// `toDay`, inclusive.
export function localDayRangeFilter(field: string, fromDay: string, toDay: string): string {
  const start = new Date(`${fromDay}T00:00:00`);
  const end = new Date(`${toDay}T00:00:00`);
  end.setDate(end.getDate() + 1);
  return `(${field} ge ${start.toISOString()} and ${field} lt ${end.toISOString()})`;
}

// OData clause matching every record whose clock-time value falls on a day from `fromDay` to
// `toDay`, inclusive.
export function clockDayRangeFilter(field: string, fromDay: string, toDay: string): string {
  const end = new Date(`${toDay}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return `(${field} ge ${fromDay}T00:00:00Z and ${field} lt ${end.toISOString()})`;
}
