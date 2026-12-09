// Henter automatisk nye data fra tilsluttede integrationer (Oura, Withings, WHOOP), når appen åbnes,
// hvis seneste synkronisering er mere end 6 timer gammel.
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { useConnections } from '@/data/hooks';
import { syncIntegration } from './ai';

const OAUTH = ['oura', 'withings', 'whoop'];

export function useAutoSync() {
  const { status } = useAuth();
  const { data: conns } = useConnections();
  const qc = useQueryClient();
  const done = useRef(false);
  useEffect(() => {
    if (status !== 'cloud' || !conns || done.current) return;
    done.current = true;
    const stale = conns.filter((c) => OAUTH.includes(c.provider) && c.status !== 'revoked'
      && (!c.last_sync_at || Date.now() - new Date(c.last_sync_at).getTime() > 6 * 36e5));
    if (!stale.length) return;
    Promise.allSettled(stale.map((c) => syncIntegration(c.provider))).then(() => qc.invalidateQueries());
  }, [status, conns, qc]);
}
