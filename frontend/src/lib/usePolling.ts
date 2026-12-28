import { usePreferences } from './preferences';

// How often live pages refresh, in milliseconds. The user chooses it in Settings; 0 switches it off.
export const usePolling = () => usePreferences().refreshSeconds * 1000;
