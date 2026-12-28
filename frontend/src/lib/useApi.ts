import { useCallback, useEffect, useRef, useState } from 'react';
import { createStore } from './store';
import type { ApiError } from './api';

// Last good answer per request, so going back to a page shows it at once while it refreshes.
// Emptied on sign-out: the next person on this browser must not see it.
const cache = new Map<string, unknown>();
// Requests on their way, so two parts of a page that need the same answer ask for it once
const inFlight = new Map<string, Promise<unknown>>();
export const clearApiCache = () => {
  cache.clear();
  inFlight.clear();
};

// Bumping this makes every mounted useApi() fetch again (after a review, a re-drive, or the refresh button).
const revision = createStore(0);
export const refreshAll = () => {
  inFlight.clear(); // those answers may be from before the change
  revision.set(revision.get() + 1);
};

interface State<T> {
  key: string | null;
  data?: T;
  error?: ApiError;
}

interface Options {
  interval?: number; // poll this often in milliseconds while the tab is visible; 0 = never
  keepPrevious?: boolean; // keep showing the last result while a new key loads (paging, filters)
}

// Fetches `key` and keeps it fresh. A failed refresh keeps the last good data and reports the error next to it.
// Pass key = null to not fetch at all.
export function useApi<T>(key: string | null, fetcher: () => Promise<T>, { interval = 0, keepPrevious = false }: Options = {}) {
  const [state, setState] = useState<State<T>>({ key: null });
  const [manual, setManual] = useState(0);
  const shared = revision.use();
  const latest = useRef(fetcher);
  useEffect(() => {
    latest.current = fetcher;
  });

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    const ask = () => {
      const running = inFlight.get(key) as Promise<T> | undefined;
      if (running) return running;
      const started = latest.current();
      inFlight.set(key, started);
      const done = () => {
        if (inFlight.get(key) === started) inFlight.delete(key);
      };
      started.then(done, done);
      return started;
    };
    const run = () =>
      ask().then(
        (data) => {
          if (cancelled) return; // an answer to a question nobody asks any more (also: signed out meanwhile)
          cache.set(key, data);
          setState({ key, data });
        },
        (error: ApiError) => {
          if (!cancelled) setState((prev) => ({ key, data: prev.key === key ? prev.data : (cache.get(key) as T | undefined), error }));
        },
      );
    void run();
    const timer = interval > 0 ? window.setInterval(() => document.visibilityState !== 'hidden' && void run(), interval) : 0;
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [key, manual, shared, interval]);

  const settled = state.key === key;
  const cached = key === null ? undefined : (cache.get(key) as T | undefined);
  return {
    data: settled ? state.data : (cached ?? (keepPrevious ? state.data : undefined)),
    error: settled ? state.error : undefined,
    loading: key !== null && !settled,
    refetch: useCallback(() => {
      if (key !== null) inFlight.delete(key);
      setManual((n) => n + 1);
    }, [key]),
  };
}
