import type { IOperationResult } from '@microsoft/power-apps/data';
import type { IGetAllOptions, IGetOptions } from '../generated/models/CommonModels';
import { MicrosoftDataverseService } from '../generated/services/MicrosoftDataverseService';

/*
 * Table access through the Dataverse connector's "current environment" operations (ListRecords,
 * GetItem, CreateRecord, …), which act on the environment the code app runs in. The app lives in
 * the same environment as its data, so no organization URL is involved. The connector is used
 * instead of the generated per-table services because the app needs $expand and FetchXML, which
 * the per-table SDK does not offer.
 */

const PREFER = 'return=representation';
// The Web API only returns "<field>@OData.Community.Display.V1.FormattedValue" annotations (lookup
// display names, choice labels) when asked — the per-table SDK always asked, and code such as the
// IPD "Audited by" header and owner/auditor names depends on them.
const ANNOTATIONS = 'odata.include-annotations="OData.Community.Display.V1.FormattedValue"';
const READ_PREFER = `${PREFER},${ANNOTATIONS}`;
const ACCEPT = 'application/json';

/** The subset of a generated per-table service that the app uses. */
type TableApi = {
  create: (...args: never[]) => Promise<unknown>;
  update: (...args: never[]) => Promise<unknown>;
  delete: (id: string) => Promise<void>;
  get: (...args: never[]) => Promise<unknown>;
  getAll: (...args: never[]) => Promise<unknown>;
};

/**
 * IGetAllOptions plus `expand`: single-valued navigation property (the lookup's schema name, e.g.
 * cpg_Patient — case-sensitive) → the related table's columns to bring back inline on each row.
 */
export type TableGetAllOptions = IGetAllOptions & { expand?: Record<string, readonly string[]> };

type Crud<S extends TableApi> = Pick<S, 'create' | 'update' | 'delete' | 'get'> & {
  getAll: (options?: TableGetAllOptions) => ReturnType<S['getAll']>;
};

function toExpand(expand: TableGetAllOptions['expand']): string | undefined {
  const clauses = Object.entries(expand ?? {}).map(([nav, select]) => (select.length ? `${nav}($select=${select.join(',')})` : nav));
  return clauses.length ? clauses.join(',') : undefined;
}

/**
 * The connector's @odata.nextLink points at its own nextLink endpoint, with the real Dataverse
 * continuation URL URL-encoded inside a `next` query parameter — so the $skiptoken has to be
 * dug out of that inner URL (a flat Dataverse nextLink is handled too).
 */
function extractSkipToken(nextLink: unknown): string | undefined {
  if (typeof nextLink !== 'string' || !nextLink) return undefined;
  try {
    const outer = new URL(nextLink);
    const inner = outer.searchParams.get('next');
    const query = inner ? inner.substring(inner.indexOf('?') + 1) : outer.search.substring(1);
    return new URLSearchParams(query).get('$skiptoken') ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Multi-select choice columns travel over the Web API as a comma-separated string ("1,2"), but the
 * generated models (and the app) use number arrays — the per-table SDK converted between the two,
 * the connector doesn't. Sending an array fails with 0x80048d19 "unexpected 'StartArray' node".
 */
function toWire(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) out[k] = Array.isArray(v) ? (v.length ? v.join(',') : null) : v;
  return out;
}

function fromWire<T>(row: T, multiSelectFields: readonly string[]): T {
  if (!row || !multiSelectFields.length) return row;
  const r = row as Record<string, unknown>;
  for (const f of multiSelectFields) {
    const v = r[f];
    if (typeof v === 'string') r[f] = v ? v.split(',').map(Number) : [];
  }
  return row;
}

const DISTINCT_PAGE_SIZE = 5000;
const DISTINCT_PARALLEL_PAGES = 4;

/**
 * Every distinct non-null value of one column, via a FetchXML `distinct` query —
 * the server returns one row per value instead of every record, which is what makes filter
 * dropdowns cheap to build. `conditions` is extra FetchXML <condition> markup ANDed with the
 * column's own not-null check. Lookup columns come back as `_<attr>_value` plus its
 * FormattedValue annotation (the display name). Throws on any failure so callers can fall back.
 */
export async function fetchDistinctValues(
  entitySet: string,
  entityLogicalName: string,
  attribute: string,
  conditions = '',
): Promise<Record<string, unknown>[]> {
  const fetchPage = async (page: number) => {
    const fetchXml =
      `<fetch distinct="true" count="${DISTINCT_PAGE_SIZE}" page="${page}">` +
      `<entity name="${entityLogicalName}"><attribute name="${attribute}"/><order attribute="${attribute}"/>` +
      `<filter type="and"><condition attribute="${attribute}" operator="not-null"/>${conditions}</filter>` +
      `</entity></fetch>`;
    const result = await MicrosoftDataverseService.ListRecords(
      entitySet, ANNOTATIONS, ACCEPT,
      undefined, undefined, undefined, undefined, undefined,
      fetchXml,
    );
    if (!result.success) throw new Error(result.error?.message ?? `Failed to load distinct ${attribute}.`);
    return (result.data?.value as unknown as Record<string, unknown>[] | undefined) ?? [];
  };

  // Page 1 alone first (most columns fit in it); beyond that, pages are requested in parallel
  // batches — high-cardinality columns such as the comma-joined diagnosis list span many pages,
  // and fetching them one at a time is what made those dropdowns slow.
  const all = await fetchPage(1);
  if (all.length < DISTINCT_PAGE_SIZE) return all;
  let previousFirst = JSON.stringify(all[0]);
  for (let start = 2; ; start += DISTINCT_PARALLEL_PAGES) {
    const batch = await Promise.all(Array.from({ length: DISTINCT_PARALLEL_PAGES }, (_, i) => fetchPage(start + i)));
    for (const rows of batch) {
      // Guard against the connector ignoring `page` and returning page 1 forever.
      const first = rows.length ? JSON.stringify(rows[0]) : '';
      if (first && first === previousFirst) throw new Error(`Paging not honored for distinct ${attribute}.`);
      previousFirst = first;
      all.push(...rows);
      if (rows.length < DISTINCT_PAGE_SIZE) return all;
    }
  }
}

/**
 * Builds a drop-in replacement for a generated per-table service (same method names and types),
 * adding $expand support, formatted-value annotations and multi-select conversion.
 */
export function dataverseTable<S extends TableApi>(entitySet: string, multiSelectFields: readonly string[] = []): Crud<S> {
  const withRow = <R extends IOperationResult<unknown>>(result: R): R => {
    if (result.success) fromWire(result.data, multiSelectFields);
    return result;
  };

  const api = {
    async create(record: Record<string, unknown>) {
      return withRow(await MicrosoftDataverseService.CreateRecord(PREFER, ACCEPT, entitySet, toWire(record)));
    },

    async update(id: string, changedFields: Record<string, unknown>) {
      return withRow(await MicrosoftDataverseService.UpdateRecord(PREFER, ACCEPT, entitySet, id, toWire(changedFields)));
    },

    async delete(id: string) {
      const result = await MicrosoftDataverseService.DeleteRecord(entitySet, id);
      if (!result.success) throw new Error(result.error?.message ?? `Failed to delete ${entitySet}(${id}).`);
    },

    async get(id: string, options?: IGetOptions) {
      return withRow(await MicrosoftDataverseService.GetItem(
        READ_PREFER, ACCEPT, entitySet, id,
        undefined,
        options?.select?.join(','),
      ));
    },

    async getAll(options: TableGetAllOptions = {}): Promise<IOperationResult<Record<string, unknown>[]>> {
      const result = await MicrosoftDataverseService.ListRecords(
        entitySet,
        options.maxPageSize ? `${ANNOTATIONS},odata.maxpagesize=${options.maxPageSize}` : ANNOTATIONS,
        ACCEPT,
        undefined,
        options.select?.join(','),
        options.filter,
        options.orderBy?.join(','),
        toExpand(options.expand),
        undefined,
        options.top,
        options.skipToken,
      );
      if (!result.success) return { success: false, data: [], error: result.error };
      const body: Record<string, unknown> = { ...result.data };
      return {
        success: true,
        data: ((body.value as Record<string, unknown>[] | undefined) ?? []).map((row) => fromWire(row, multiSelectFields)),
        skipToken: extractSkipToken(body['@odata.nextLink']),
      };
    },
  };
  return api as unknown as Crud<S>;
}
