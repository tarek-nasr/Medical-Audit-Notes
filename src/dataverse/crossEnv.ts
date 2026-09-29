import type { IOperationResult } from '@microsoft/power-apps/data';
import type { IGetAllOptions, IGetOptions } from '../generated/models/CommonModels';
import { MicrosoftDataverseService } from '../generated/services/MicrosoftDataverseService';

/**
 * The Dataverse environment that holds the app's data. The code app itself is deployed to a
 * different environment (cd78a59b-…, org998df960), and the generated per-table services always
 * hit the app's home environment — so every table goes through the connector's
 * *WithOrganization operations, which take the target org explicitly.
 */
export const DATA_ORG_URL = 'https://org319b4ea9.crm4.dynamics.com';

const PREFER = 'return=representation';
const ACCEPT = 'application/json';

/** The subset of a generated per-table service that the app uses. */
type TableApi = {
  create: (...args: never[]) => Promise<unknown>;
  update: (...args: never[]) => Promise<unknown>;
  delete: (id: string) => Promise<void>;
  get: (...args: never[]) => Promise<unknown>;
  getAll: (...args: never[]) => Promise<unknown>;
};

type Crud<S extends TableApi> = Pick<S, 'create' | 'update' | 'delete' | 'get' | 'getAll'>;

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
 * Builds a drop-in replacement for a generated per-table service (same method names and types)
 * that reads and writes the table in DATA_ORG_URL instead of the app's home environment.
 */
export function crossEnvTable<S extends TableApi>(entitySet: string): Crud<S> {
  const api = {
    async create(record: Record<string, unknown>) {
      return MicrosoftDataverseService.CreateRecordWithOrganization(PREFER, ACCEPT, DATA_ORG_URL, entitySet, record);
    },

    async update(id: string, changedFields: Record<string, unknown>) {
      return MicrosoftDataverseService.UpdateRecordWithOrganization(PREFER, ACCEPT, DATA_ORG_URL, entitySet, id, changedFields);
    },

    async delete(id: string) {
      const result = await MicrosoftDataverseService.DeleteRecordWithOrganization(DATA_ORG_URL, entitySet, id);
      if (!result.success) throw new Error(result.error?.message ?? `Failed to delete ${entitySet}(${id}).`);
    },

    async get(id: string, options?: IGetOptions) {
      return MicrosoftDataverseService.GetItemWithOrganization(
        PREFER, ACCEPT, DATA_ORG_URL, entitySet, id,
        undefined, undefined,
        options?.select?.join(','),
      );
    },

    async getAll(options: IGetAllOptions = {}): Promise<IOperationResult<Record<string, unknown>[]>> {
      const result = await MicrosoftDataverseService.ListRecordsWithOrganization(
        DATA_ORG_URL, entitySet,
        options.maxPageSize ? `odata.maxpagesize=${options.maxPageSize}` : undefined,
        ACCEPT,
        undefined, undefined,
        options.select?.join(','),
        options.filter,
        options.orderBy?.join(','),
        undefined, undefined,
        options.top,
        options.skipToken,
      );
      if (!result.success) return { success: false, data: [], error: result.error };
      const body = result.data ?? {};
      return {
        success: true,
        data: (body.value as Record<string, unknown>[] | undefined) ?? [],
        skipToken: extractSkipToken(body['@odata.nextLink']),
      };
    },
  };
  return api as unknown as Crud<S>;
}
