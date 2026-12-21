import { createContext, useCallback, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { authApi } from '../api/services';
import { refreshSession, tokens } from '../api/http';
import type { AuthResponse, RegisterRequest, User } from '../types/api';

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string, remember?: boolean) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
  setUser: Dispatch<SetStateAction<User | null>>;
  acceptTokens: (auth: AuthResponse, remember?: boolean) => User;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => !!tokens.refresh);

  // Restore the session on first load: the refresh token buys a fresh access token and the user.
  useEffect(() => {
    if (!tokens.refresh) {
      setLoading(false);
      return undefined;
    }
    let alive = true;
    refreshSession()
      .then((data) => alive && data && setUser(data.user))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  // The HTTP layer fires this when a refresh is rejected (the session is really over).
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('playme:logout', onLogout);
    return () => window.removeEventListener('playme:logout', onLogout);
  }, []);

  /** Stores the tokens from a login/register/password-change response and signs the user in. */
  const accept = useCallback((auth: AuthResponse, remember?: boolean): User => {
    tokens.save(auth, remember);
    setUser(auth.user);
    return auth.user;
  }, []);

  const login = useCallback(
    async (identifier: string, password: string, remember = true) => accept(await authApi.login(identifier, password), remember),
    [accept],
  );
  const register = useCallback(async (payload: RegisterRequest) => accept(await authApi.register(payload), true), [accept]);

  const logout = useCallback(async () => {
    const refreshToken = tokens.refresh;
    tokens.clear();
    setUser(null);
    if (refreshToken) {
      try { await authApi.logout(refreshToken); } catch { /* best effort */ }
    }
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user, loading, login, register, logout, setUser, acceptTokens: accept,
    isAdmin: user?.role === 'ADMIN',
  }), [user, loading, login, register, logout, accept]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** For pages behind <RequireAuth>: the signed-in user, never null. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser must be used on a signed-in page');
  return user;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
