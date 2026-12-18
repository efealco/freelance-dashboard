import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from '../AuthContext';

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

beforeEach(() => {
  window.localStorage.clear();
});

test('starts signed out and becomes ready', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper });
  expect(result.current.user).toBeNull();
  expect(result.current.ready).toBe(true);
});

test('login returns the user and persists the session', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper });

  let user: ReturnType<typeof result.current.login> = null;
  act(() => {
    user = result.current.login('CLIENT@demo.dev', 'client123');
  });

  expect(user).toEqual({ email: 'client@demo.dev', name: 'Northwind Studio', role: 'client' });
  expect(result.current.user).toEqual(user);
  expect(window.localStorage.getItem('freelance-dashboard:session')).toBe('client@demo.dev');
});

test('login with a wrong password leaves the user signed out', () => {
  const { result } = renderHook(() => useAuth(), { wrapper });
  act(() => {
    result.current.login('freelancer@demo.dev', 'nope');
  });
  expect(result.current.user).toBeNull();
});

test('logout clears the session', () => {
  const { result } = renderHook(() => useAuth(), { wrapper });
  act(() => {
    result.current.login('freelancer@demo.dev', 'freelancer123');
  });
  act(() => {
    result.current.logout();
  });
  expect(result.current.user).toBeNull();
  expect(window.localStorage.getItem('freelance-dashboard:session')).toBeNull();
});

test('restores a stored session on mount', async () => {
  window.localStorage.setItem('freelance-dashboard:session', 'freelancer@demo.dev');
  const { result } = renderHook(() => useAuth(), { wrapper });
  expect(result.current.user?.role).toBe('freelancer');
});
