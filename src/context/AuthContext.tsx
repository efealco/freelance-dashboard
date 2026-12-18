'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { authenticate, findUser, type User } from '@/features/auth/mockUsers';
import { setSessionRole } from '@/services/mockApi';

const SESSION_KEY = 'freelance-dashboard:session';

type AuthContextValue = {
  user: User | null;
  /** False until the stored session has been read in the browser. */
  ready: boolean;
  /** Returns the signed-in user, or null when the credentials are wrong. */
  login: (email: string, password: string) => User | null;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// The session lives in localStorage and is exposed through useSyncExternalStore.
// During server rendering and hydration the snapshot is `undefined` (not read
// yet), so the first client render matches the server output.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SESSION_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function getSnapshot(): string | null {
  return window.localStorage.getItem(SESSION_KEY);
}

function getServerSnapshot(): string | null | undefined {
  return undefined;
}

function writeSession(email: string | null) {
  if (email) window.localStorage.setItem(SESSION_KEY, email);
  else window.localStorage.removeItem(SESSION_KEY);
  listeners.forEach((listener) => listener());
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const storedEmail = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = storedEmail !== undefined;
  const user = useMemo(
    () => (storedEmail ? findUser(storedEmail) : null),
    [storedEmail],
  );

  // Keep the role sent with API requests in step with the signed-in user.
  const role = user?.role ?? null;
  useEffect(() => {
    setSessionRole(role);
  }, [role]);

  const login = useCallback((email: string, password: string) => {
    const authenticated = authenticate(email, password);
    if (authenticated) writeSession(authenticated.email);
    return authenticated;
  }, []);

  const logout = useCallback(() => writeSession(null), []);

  const value = useMemo(
    () => ({ user, ready, login, logout }),
    [user, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
