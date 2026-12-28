import { getPreferences } from './preferences';

// The pressed key, if it counts as a shortcut: they are switched on, no menu key is held, and nobody is typing
export function shortcutKey(e: KeyboardEvent): string | null {
  if (!getPreferences().shortcuts || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.target instanceof Element && e.target.closest('input, textarea, select')) return null;
  return e.key.toLowerCase();
}
