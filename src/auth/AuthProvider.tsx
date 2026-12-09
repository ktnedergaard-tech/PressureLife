import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { CloudStore, LocalStore, type DataStore } from '@/data/store';

type Status = 'loading' | 'signedOut' | 'cloud' | 'local';
interface AuthCtx {
  status: Status;
  store: DataStore | null;
  session: Session | null;
  user: { id: string; email: string | null; name: string | null; avatar: string | null } | null;
  signInWithGoogle: () => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  useLocalMode: () => void;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [local, setLocal] = useState(() => localStorage.getItem('pl.mode') === 'local');
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); qc.clear(); });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const value = useMemo<AuthCtx>(() => {
    const status: Status = !ready ? 'loading' : session ? 'cloud' : local ? 'local' : 'signedOut';
    const store = status === 'cloud' ? new CloudStore(supabase!, session!.user.id) : status === 'local' ? new LocalStore() : null;
    const u = session?.user;
    return {
      status, store, session,
      user: u ? { id: u.id, email: u.email ?? null, name: (u.user_metadata?.full_name as string) ?? null, avatar: (u.user_metadata?.avatar_url as string) ?? null }
        : status === 'local' ? { id: 'local', email: null, name: null, avatar: null } : null,
      signInWithGoogle: async () => {
        if (!supabase) throw new Error('backend_not_configured');
        localStorage.removeItem('pl.mode');
        const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + import.meta.env.BASE_URL } });
        if (error) throw error;
      },
      // E-mail-kode: hele login sker inde i appen (ingen redirect), så sessionen gemmes også i iOS-hjemmeskærms-appen.
      sendEmailCode: async (email) => {
        if (!supabase) throw new Error('backend_not_configured');
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
        if (error) throw error;
      },
      verifyEmailCode: async (email, code) => {
        if (!supabase) throw new Error('backend_not_configured');
        localStorage.removeItem('pl.mode');
        const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
        if (error) throw error;
      },
      useLocalMode: () => { localStorage.setItem('pl.mode', 'local'); setLocal(true); qc.clear(); },
      signOut: async () => {
        if (session && supabase) await supabase.auth.signOut();
        localStorage.removeItem('pl.mode');
        setLocal(false);
        qc.clear();
      },
    };
  }, [ready, session, local, qc]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
