import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export interface AsyncState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
}

export interface UseAsync<T> extends AsyncState<T> {
  reload: () => Promise<T | null>;
  /** Replace the data, or derive it from the previous value (optimistic updates). */
  setData: (updater: T | null | ((previous: T | null) => T | null)) => void;
}

/**
 * Runs an async function on mount / when deps change and tracks loading + error.
 * Stale responses (from a previous deps value) are ignored.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList = []): UseAsync<T> {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, loading: true });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const run = useCallback((): Promise<T | null> => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    return fnRef.current()
      .then((data) => {
        if (id === seq.current) setState({ data, error: null, loading: false });
        return data;
      })
      .catch((error: unknown) => {
        if (id === seq.current) setState((s) => ({ data: s.data, error, loading: false }));
        return null;
      });
  }, []);

  useEffect(() => {
    run();
    return () => { seq.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const setData = useCallback((updater: T | null | ((previous: T | null) => T | null)) => {
    setState((s) => ({
      ...s,
      data: typeof updater === 'function' ? (updater as (previous: T | null) => T | null)(s.data) : updater,
    }));
  }, []);

  return { ...state, reload: run, setData };
}
