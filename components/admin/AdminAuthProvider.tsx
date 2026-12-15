'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

type AdminUser = { email: string };

export type LoginResult = { ok: true } | { ok: false; error: string };

type AdminAuth = {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuth | undefined>(undefined);

/**
 * The session lives in an HttpOnly cookie set by the server (/api/admin/login).
 * This provider only mirrors what the server says, so nothing here can grant access.
 */
export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/admin/session', { cache: 'no-store' });
        if (!cancelled && res.ok) {
          const data = await res.json();
          setUser(data.user ?? null);
        }
      } catch {
        // treat as signed out
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.user) {
        setUser(data.user);
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Invalid email or password.' };
    } catch {
      return { ok: false, error: 'Could not reach the server. Please try again.' };
    }
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // cookie will expire on its own
    }
  }, []);

  return (
    <AdminAuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
