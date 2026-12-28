import { createContext } from 'react';
import type { Session } from './session';

export interface AuthState {
  session: Session | null;
  expired: boolean; // the last session ended by itself (expired or rejected), not by signing out
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);
