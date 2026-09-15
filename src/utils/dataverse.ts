import type { IOperationResult } from '@microsoft/power-apps/data';

/** Follows `skipToken` across pages until the server reports no more, returning the full result set. */
export async function fetchAllPages<T>(
  fetchPage: (skipToken?: string) => Promise<IOperationResult<T[]>>,
): Promise<T[]> {
  let all: T[] = [];
  let token: string | undefined;
  for (;;) {
    const result = await fetchPage(token);
    if (!result.success) throw new Error(result.error?.message ?? 'Failed to load data.');
    all = all.concat(result.data ?? []);
    token = result.skipToken;
    if (!token) break;
  }
  return all;
}
