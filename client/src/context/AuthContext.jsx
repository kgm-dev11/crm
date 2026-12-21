import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { crmApi } from '@/services/crmApi';
import { setCsrfToken } from '@/services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const data = await crmApi.getMe();
      setCsrfToken(data?.csrfToken || null);
      setUser(data?.user || null);
    } catch {
      setCsrfToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Listen for session expiration emitted by Axios interceptor
  useEffect(() => {
    function handleExpired() {
      setCsrfToken(null);
      setUser(null);
    }
    window.addEventListener('pv-auth-expired', handleExpired);
    return () => window.removeEventListener('pv-auth-expired', handleExpired);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await crmApi.login({ email, password });
    setCsrfToken(data?.csrfToken || null);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await crmApi.logout();
    } catch {
      // Ignore network errors on logout and clear local session state
    } finally {
      setCsrfToken(null);
      setUser(null);
    }
  }, []);

  const can = useCallback(
    (permissionCode) => {
      if (!user) return false;
      if (user.canonicalRoles?.includes('OWNER')) return true;
      return Array.isArray(user.permissions) && user.permissions.includes(permissionCode);
    },
    [user]
  );

  const hasAnyPermission = useCallback(
    (...codes) => codes.some((code) => can(code)),
    [can]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      authenticated: Boolean(user),
      login,
      logout,
      refreshSession,
      can,
      hasAnyPermission,
    }),
    [user, loading, login, logout, refreshSession, can, hasAnyPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
