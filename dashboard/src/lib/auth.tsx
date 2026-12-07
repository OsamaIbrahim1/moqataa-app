'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getToken, onUnauthorized, setToken } from './api';

interface Admin {
  id: number;
  name: string;
  email: string;
  image?: { secure_url?: string } | null;
  role?: string;
}
interface AuthState {
  admin: Admin | null;
  ready: boolean;
  /** the public demo account can look at everything but change nothing */
  readOnly: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthState | null>(null);
const ADMIN_KEY = 'moqataa.admin';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [ready, setReady] = useState(false);

  const signOut = useCallback(() => {
    setToken(null);
    try { localStorage.removeItem(ADMIN_KEY); } catch { /* ignore */ }
    setAdmin(null);
    router.replace('/login');
  }, [router]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ADMIN_KEY);
      if (saved && getToken()) setAdmin(JSON.parse(saved));
    } catch { /* ignore */ }
    setReady(true);
  }, []);

  useEffect(() => {
    onUnauthorized(signOut);
    return () => onUnauthorized(null);
  }, [signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data } = await api<Admin & { token: string }>('/admin/signIn', { method: 'POST', body: { email, password }, auth: false });
    const { token, ...profile } = data;
    setToken(token);
    try { localStorage.setItem(ADMIN_KEY, JSON.stringify(profile)); } catch { /* ignore */ }
    setAdmin(profile);
  }, []);

  return <AuthContext.Provider value={{ admin, ready, readOnly: admin?.role === 'demo', signIn, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
