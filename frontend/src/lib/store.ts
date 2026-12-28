import { useSyncExternalStore } from 'react';

// A tiny shared value that components can subscribe to. Enough for a refresh counter and the preferences.
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const get = () => value;
  const set = (next: T) => {
    value = next;
    listeners.forEach((fn) => fn());
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  };
  const use = () => useSyncExternalStore(subscribe, get, get);
  return { get, set, use };
}
