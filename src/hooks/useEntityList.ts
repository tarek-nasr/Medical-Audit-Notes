import { useEffect, useState, useCallback } from 'react';
import type { IOperationResult } from '@microsoft/power-apps/data';

export function useEntityList<T>(fetcher: () => Promise<IOperationResult<T[]>>) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetcher();
      if (result.success) {
        setRows(result.data ?? []);
      } else {
        setError(result.error?.message ?? 'Failed to load data.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Kicks off the initial fetch; setState calls happen inside `load`, not synchronously here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return { rows, loading, error, reload: load };
}
