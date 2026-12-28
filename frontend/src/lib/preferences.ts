import { createStore } from './store';

// Personal settings. The backend has no place to store them, so they live in this browser's localStorage.
export interface Preferences {
  refreshSeconds: 0 | 10 | 30 | 60; // 0 = only when asked
  trendHours: 24 | 72 | 168;
  pageSize: 20 | 50 | 100;
  motion: 'system' | 'reduced';
  sidebar: 'full' | 'compact';
  shortcuts: boolean; // single keys such as F and J
  notifyReviews: boolean;
  notifySystem: boolean; // admins only: dependencies down, stuck payments
}

const KEY = 'fraudguard.preferences';

export const DEFAULTS: Preferences = {
  refreshSeconds: 10, trendHours: 24, pageSize: 20, motion: 'system', sidebar: 'full', shortcuts: true, notifyReviews: true, notifySystem: true,
};

// Storage can be blocked or hold something old: fall back to the defaults field by field
function load(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences>;
    const known = Object.fromEntries(
      Object.entries(saved).filter(([k, v]) => k in DEFAULTS && typeof v === typeof DEFAULTS[k as keyof Preferences]),
    );
    return { ...DEFAULTS, ...known };
  } catch {
    return DEFAULTS;
  }
}

const store = createStore<Preferences>(load());

const apply = (p: Preferences) => {
  document.documentElement.dataset.motion = p.motion;
  document.documentElement.dataset.shortcuts = p.shortcuts ? 'on' : 'off';
};
apply(store.get());

export const usePreferences = store.use;
export const getPreferences = store.get;

export function setPreferences(patch: Partial<Preferences>): void {
  const next = { ...store.get(), ...patch };
  store.set(next);
  apply(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* it applies now, it just will not be remembered */
  }
}

export const reducedMotion = () =>
  store.get().motion === 'reduced' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
