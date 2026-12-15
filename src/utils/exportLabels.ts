// Excel export label helpers. The data layer never fills the "…name" companion properties, so
// choice labels come from the generated enum maps and lookup names from the FormattedValue
// annotation Dataverse returns with each row (dataverseTable requests it on every read).

/** Label of a single choice value, from a generated enum map. */
export function label(map: Record<number, string>, v?: number | null): string {
  return v != null ? (map[v] ?? '').trim() : '';
}

/** Comma-separated labels of a multi-select choice value. */
export function labels(map: Record<number, string>, v?: number[] | null): string {
  return (v ?? []).map((x) => label(map, x)).filter(Boolean).join(', ');
}

/** Display name of a lookup, e.g. formatted(row, '_cpg_doctorname_value'). */
export function formatted(row: object | null | undefined, lookupField: string): string {
  return (row as Record<string, string> | null | undefined)?.[`${lookupField}@OData.Community.Display.V1.FormattedValue`] || '';
}

/**
 * Drops empty-string values from an export row so json_to_sheet leaves those cells truly blank.
 * An '' cell is still a (text) cell, and Excel's COUNTA / PivotTable "Count" counts it — unlike
 * Dataverse's own Export to Excel, which leaves empty columns blank.
 */
export function withBlankCells<T extends object>(row: T): Partial<T> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === '' ? undefined : v])) as Partial<T>;
}
