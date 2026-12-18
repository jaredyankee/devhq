import { useCallback, useEffect, useState } from 'react';
import { UnauthorizedError } from './api';

const REFRESH_EVERY_MS = 30_000;

/** Loads data now and every 30 seconds. Returns `reload` for use after an edit. */
export function useLoader<T>(load: () => Promise<T>, onUnauthorized: () => void) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();

  const reload = useCallback(async () => {
    try {
      setData(await load());
      setError(undefined);
    } catch (caught) {
      if (caught instanceof UnauthorizedError) return onUnauthorized();
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    }
  }, [load, onUnauthorized]);

  useEffect(() => {
    reload();
    const timer = setInterval(reload, REFRESH_EVERY_MS);
    return () => clearInterval(timer);
  }, [reload]);

  return { data, error, reload };
}
