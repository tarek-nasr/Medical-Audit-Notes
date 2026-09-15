import { useEffect, useRef, useState, useCallback } from 'react';
import type { IOperationResult } from '@microsoft/power-apps/data';
import { useToast } from '../components/Toast';
import { fetchAllPages } from '../utils/dataverse';

export function useEntityList<T>(fetcher: (skipToken?: string) => Promise<IOperationResult<T[]>>) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const isFirstLoad = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const wasManualReload = !isFirstLoad.current;
    try {
      // Pages through the full matching result set (no silent 5000-row ceiling).
      const all = await fetchAllPages(fetcher);
      setRows(all);
      if (wasManualReload) toast('Refreshed', 'Data reloaded successfully.', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data.';
      setError(message);
      toast('Load failed', message, 'alert');
    } finally {
      setLoading(false);
      isFirstLoad.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  useEffect(() => {
    // Kicks off the initial fetch; setState calls happen inside `load`, not synchronously here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return { rows, loading, error, reload: load };
}
