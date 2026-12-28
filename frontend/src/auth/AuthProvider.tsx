import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loginRequest } from '../lib/api';
import { clearApiCache } from '../lib/useApi';
import { AuthContext } from './authContext';
import { clearSession, loadSession, onUnauthorized, saveSession, type Session } from './session';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [expired, setExpired] = useState(false);

  const end = useCallback((byItself: boolean) => {
    clearSession();
    clearApiCache(); // the next person to sign in here must not see this person's data
    setSession(null);
    setExpired(byItself);
  }, []);

  // A 401 from any API call (expired or invalid token) ends the session
  useEffect(() => onUnauthorized(() => end(true)), [end]);

  const login = useCallback(async (username: string, password: string) => {
    const r = await loginRequest(username, password);
    const next: Session = {
      accessToken: r.accessToken, username: r.username, role: r.role, expiresAt: Date.now() + r.expiresInSeconds * 1000,
    };
    saveSession(next);
    setExpired(false);
    setSession(next);
  }, []);

  const logout = useCallback(() => end(false), [end]);
  const value = useMemo(() => ({ session, expired, login, logout }), [session, expired, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
