import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, Unplug, Smartphone, Handshake, Ban, KeyRound, Info, Star } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthProvider';
import { useConnections, useStore } from '@/data/hooks';
import { Button, PageHeader, Spinner, cx } from '@/components/ui';
import { integrationStatus, startIntegration, disconnectIntegration, syncIntegration, type ProviderStatus } from '@/lib/ai';
import { PROVIDER_LIST, PROVIDER_META } from '@/lib/providers';
import { nativeHealth, HEALTHKIT_READ, mapHealthSamples } from '@/native/health';
import { fmtDate, fmtTime } from '@/lib/format';
import { periodForDate } from '@shared/bp';
import { supabase } from '@/lib/supabase';
import AppleHealthSetup from './AppleHealthSetup';

type State = 'connected' | 'available' | 'needs_keys' | 'needs_account' | 'native_required' | 'partner_required' | 'unavailable';

export default function Integrations() {
  const { t, locale } = useI18n();
  const { status } = useAuth();
  const store = useStore();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { data: conns = [] } = useConnections();
  const { data: server } = useQuery({ queryKey: ['integrations-status'], queryFn: integrationStatus, enabled: status === 'cloud', retry: 0 });
  const providers: ProviderStatus[] = PROVIDER_LIST.map((p) => server?.find((s) => s.id === p.id) ?? p);
  const [busy, setBusy] = useState<string | null>(null);
  const [ahOpen, setAhOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const native = nativeHealth();
  const refresh = () => qc.invalidateQueries();

  useEffect(() => {
    const p = params.get('integration'), s = params.get('status');
    if (!p) return;
    setParams({}, { replace: true });
    if (s === 'ok') {
      setMsg({ ok: true, text: t('int.connectedMsg', { name: PROVIDER_META[p]?.name ?? p }) });
      sync(p);
    } else setMsg({ ok: false, text: t('int.failedMsg') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stateOf = (p: ProviderStatus): State => {
    if (conns.some((c) => c.provider === p.id && c.status !== 'revoked')) return 'connected';
    if (p.id === 'apple_health' && !native) return status === 'cloud' ? 'available' : 'needs_account';
    if (p.availability === 'native_required') return native ? 'available' : 'native_required';
    if (p.availability === 'partner_required') return 'partner_required';
    if (p.availability === 'unavailable') return 'unavailable';
    if (status !== 'cloud') return 'needs_account';
    return p.configured ? 'available' : 'needs_keys';
  };

  async function sync(id: string) {
    setBusy(id);
    try { const r = await syncIntegration(id); setMsg({ ok: true, text: t('int.synced', { n: r.metrics + r.readings }) }); refresh(); }
    catch { setMsg({ ok: false, text: t('int.syncFailed') }); }
    finally { setBusy(null); }
  }

  async function connect(p: ProviderStatus) {
    if (p.id === 'apple_health' && !native) { setAhOpen(true); return; }
    setBusy(p.id);
    try {
      if (p.availability === 'native_required' && native) {
        const { granted } = await native.requestAuthorization({ read: HEALTHKIT_READ, write: ['bloodPressure'] });
        if (!granted) throw new Error('denied');
        const { samples } = await native.query({ types: HEALTHKIT_READ, startDate: new Date(Date.now() - 90 * 864e5).toISOString(), endDate: new Date().toISOString() });
        const { metrics, readings } = mapHealthSamples(samples);
        if (metrics.length) await store.upsert('health_metrics', metrics.map((m) => ({ ...m, source: p.id, is_demo: false })), 'user_id,date,type,source');
        if (readings.length) await store.upsert('bp_readings', readings.map((r) => ({ ...r, source: p.id, period: periodForDate(new Date(r.measured_at)), symptoms: [], is_demo: false })), 'user_id,source,measured_at');
        setMsg({ ok: true, text: t('int.synced', { n: metrics.length + readings.length }) });
        refresh();
      } else {
        const { url } = await startIntegration(p.id);
        window.location.href = url;
        return;
      }
    } catch { setMsg({ ok: false, text: t('int.failedMsg') }); }
    setBusy(null);
  }

  async function disconnect(id: string) {
    if (!confirm(t('int.disconnectConfirm'))) return;
    setBusy(id);
    try {
      if (id === 'apple_health' && supabase) {
        // Genvejens nøgle slettes, så den ikke længere kan sende data.
        await supabase.from('health_import_tokens').delete().neq('user_id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('integration_connections').delete().eq('provider', 'apple_health');
      } else await disconnectIntegration(id);
      refresh();
    } finally { setBusy(null); }
  }

  const BADGE: Record<State, { I: typeof Info; c: string }> = {
    connected: { I: CheckCircle2, c: 'text-[#30D158] bg-[#30D158]/12' },
    available: { I: KeyRound, c: 'text-accent bg-accent/10' },
    needs_keys: { I: KeyRound, c: 'text-muted bg-line/[0.06]' },
    needs_account: { I: KeyRound, c: 'text-muted bg-line/[0.06]' },
    native_required: { I: Smartphone, c: 'text-muted bg-line/[0.06]' },
    partner_required: { I: Handshake, c: 'text-muted bg-line/[0.06]' },
    unavailable: { I: Ban, c: 'text-muted bg-line/[0.06]' },
  };

  return (
    <div>
      <PageHeader title={t('nav.integrations')} subtitle={t('int.subtitle')} />
      <div className="card p-4 text-[13px] leading-snug flex gap-2.5 mb-4"><Info size={16} className="text-accent shrink-0 mt-0.5" />{t('int.honest')}</div>
      {msg && <div className={cx('rounded-2xl p-3 mb-4 text-[14px]', msg.ok ? 'bg-[#30D158]/12 text-[#1f9d45]' : 'bg-red-500/10 text-red-500')}>{msg.text}</div>}

      <div className="space-y-3">
        {providers.map((p) => {
          const st = stateOf(p);
          const meta = PROVIDER_META[p.id];
          const conn = conns.find((c) => c.provider === p.id);
          const B = BADGE[st];
          return (
            <div key={p.id} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl grid place-items-center text-white text-[20px] font-bold shrink-0" style={{ background: meta.color }}>{meta.letter}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold flex items-center gap-1.5">{meta.name}{p.id === 'apple_health' && <Star size={13} className="text-[#FFD60A]" fill="#FFD60A" />}</div>
                  <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold mt-1', B.c)}><B.I size={11} />{t(`int.state.${st}`)}</span>
                </div>
                {st === 'available' && <Button className="!py-2 !px-4 text-[14px]" disabled={busy === p.id} onClick={() => connect(p)}>{busy === p.id ? <Spinner /> : p.id === 'apple_health' && !native ? t('ah.setup') : t('int.connect')}</Button>}
              </div>
              <div className="flex flex-wrap gap-1 mt-3">{p.dataTypes.map((d) => <span key={d} className="text-[11px] rounded-full bg-elev px-2 py-0.5 text-muted">{t(`int.data.${d}`)}</span>)}</div>
              {st !== 'connected' && st !== 'available' && <p className="text-[12px] text-muted mt-2 leading-snug">{t(`int.explain.${st}`)}</p>}
              {st === 'connected' && conn && (
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex-1 text-[12px] text-muted">{conn.last_sync_at ? `${t('int.lastSync')}: ${fmtDate(conn.last_sync_at, locale)} ${fmtTime(conn.last_sync_at, locale)}` : t('int.neverSynced')}{conn.last_error ? ` · ${t('int.error')}` : ''}</div>
                  {p.id === 'apple_health' && !native
                    ? <Button variant="secondary" className="!py-2 !px-3 text-[13px]" onClick={() => setAhOpen(true)}><KeyRound size={15} /></Button>
                    : <Button variant="secondary" className="!py-2 !px-3 text-[13px]" disabled={busy === p.id} onClick={() => sync(p.id)}>{busy === p.id ? <Spinner /> : <RefreshCw size={15} />}</Button>}
                  <Button variant="danger" className="!py-2 !px-3 text-[13px]" onClick={() => disconnect(p.id)}><Unplug size={15} /></Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[12px] text-muted mt-4 px-1 leading-snug">{t('int.footer')}</p>
      <AppleHealthSetup open={ahOpen} onClose={() => { setAhOpen(false); refresh(); }} />
    </div>
  );
}
