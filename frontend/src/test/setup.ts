import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

// Node 25 ships its own experimental localStorage that hides jsdom's and is missing methods such as clear().
// A plain in-memory replacement keeps the tests independent of the Node version.
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}
vi.stubGlobal('localStorage', memoryStorage());

// jsdom has no layout: scrolling does nothing, and the page is told to keep still
window.scrollTo = () => undefined;
window.matchMedia = ((query: string) => ({
  matches: query.includes('reduce'), media: query, onchange: null,
  addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
})) as typeof window.matchMedia;

// Pages are loaded on demand, and the first load of a page in a test run takes a moment
configure({ asyncUtilTimeout: 5000 });

// Imported after the replacements above, because these modules read them when they load
const { server } = await import('./server');
const { clearApiCache } = await import('../lib/useApi');
const { DEFAULTS, setPreferences } = await import('../lib/preferences');

// MSW answers fetch() calls with the fake API in server.ts, so no backend is needed.
// onUnhandledRequest: 'error' makes a forgotten handler fail the test instead of silently hitting the network.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  clearApiCache();
  setPreferences(DEFAULTS);
  sessionStorage.clear();
  localStorage.clear();
});
afterAll(() => server.close());
