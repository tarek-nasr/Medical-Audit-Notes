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

/**
 * Splits `ids` into chunks of `chunkSize` and runs `fetchChunk` on up to `concurrency` chunks at a
 * time, returning every row. Looking up thousands of parent records 50 ids at a time, one request
 * after another, is what made the child-record lists slow to show their patient columns.
 */
export async function fetchInChunks<T>(
  ids: string[],
  chunkSize: number,
  fetchChunk: (chunk: string[]) => Promise<T[]>,
  concurrency = 6,
): Promise<T[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += chunkSize) chunks.push(ids.slice(i, i + chunkSize));
  const results: T[][] = new Array(chunks.length);
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const index = next++;
      results[index] = await fetchChunk(chunks[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, chunks.length) }, worker));
  return results.flat();
}
