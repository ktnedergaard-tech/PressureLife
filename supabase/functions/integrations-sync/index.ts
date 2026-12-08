// Synkroniserer data fra tilsluttede integrationer (seneste 30 dage) ind i health_metrics / bp_readings.
import { json, preflight, userClient, adminClient } from '../_shared/http.ts';
import { PROVIDERS, credentials, type ProviderId } from '../_shared/providers.ts';
import { periodForDate } from '../_shared/bp.ts';

type Metric = { date: string; type: string; value: number };
type BP = { measured_at: string; systolic: number; diastolic: number; pulse: number | null };
interface Tokens { access_token: string; refresh_token: string | null; expires_at: string | null }

const day = (d: Date) => d.toISOString().slice(0, 10);

async function refresh(provider: ProviderId, t: Tokens): Promise<Tokens> {
  if (!t.expires_at || new Date(t.expires_at).getTime() > Date.now() + 60000 || !t.refresh_token) return t;
  const p = PROVIDERS.find((x) => x.id === provider)!;
  const c = credentials(p)!;
  const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: c.id, client_secret: c.secret });
  if (provider === 'withings') body.set('action', 'requesttoken');
  if (provider === 'whoop') body.set('scope', 'offline');
  const res = await fetch(p.tokenUrl!, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await res.json();
  const n = provider === 'withings' ? data.body : data;
  if (!n?.access_token) throw new Error('refresh_failed');
  return { access_token: n.access_token, refresh_token: n.refresh_token ?? t.refresh_token, expires_at: new Date(Date.now() + Number(n.expires_in ?? 3600) * 1000).toISOString() };
}

async function withings(tok: string, since: Date) {
  const h = { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/x-www-form-urlencoded' };
  const metrics: Metric[] = [], bps: BP[] = [];
  const meas = await (await fetch('https://wbsapi.withings.net/measure', { method: 'POST', headers: h,
    body: new URLSearchParams({ action: 'getmeas', meastypes: '1,9,10,11', category: '1', startdate: String(Math.floor(since.getTime() / 1000)), enddate: String(Math.floor(Date.now() / 1000)) }) })).json();
  for (const g of meas.body?.measuregrps ?? []) {
    const v: Record<number, number> = {};
    for (const m of g.measures) v[m.type] = m.value * 10 ** m.unit;
    const at = new Date(g.date * 1000);
    if (v[10] && v[9]) bps.push({ measured_at: at.toISOString(), systolic: Math.round(v[10]), diastolic: Math.round(v[9]), pulse: v[11] ? Math.round(v[11]) : null });
    if (v[1]) metrics.push({ date: day(at), type: 'weight_kg', value: Math.round(v[1] * 10) / 10 });
  }
  const act = await (await fetch('https://wbsapi.withings.net/v2/measure', { method: 'POST', headers: h,
    body: new URLSearchParams({ action: 'getactivity', startdateymd: day(since), enddateymd: day(new Date()), data_fields: 'steps' }) })).json();
  for (const a of act.body?.activities ?? []) if (a.steps != null) metrics.push({ date: a.date, type: 'steps', value: a.steps });
  const sl = await (await fetch('https://wbsapi.withings.net/v2/sleep', { method: 'POST', headers: h,
    body: new URLSearchParams({ action: 'getsummary', startdateymd: day(since), enddateymd: day(new Date()), data_fields: 'total_sleep_time' }) })).json();
  for (const s of sl.body?.series ?? []) if (s.data?.total_sleep_time) metrics.push({ date: s.date, type: 'sleep_hours', value: Math.round((s.data.total_sleep_time / 3600) * 10) / 10 });
  return { metrics, bps };
}

async function oura(tok: string, since: Date) {
  const h = { Authorization: `Bearer ${tok}` };
  const q = `start_date=${day(since)}&end_date=${day(new Date(Date.now() + 86400000))}`;
  const get = async (p: string) => (await (await fetch(`https://api.ouraring.com/v2/usercollection/${p}?${q}`, { headers: h })).json()).data ?? [];
  const metrics: Metric[] = [];
  for (const a of await get('daily_activity')) {
    metrics.push({ date: a.day, type: 'steps', value: a.steps });
    if (a.active_calories != null) metrics.push({ date: a.day, type: 'active_kcal', value: a.active_calories });
  }
  for (const s of await get('sleep')) {
    if (s.type !== 'long_sleep') continue;
    metrics.push({ date: s.day, type: 'sleep_hours', value: Math.round((s.total_sleep_duration / 3600) * 10) / 10 });
    if (s.average_hrv) metrics.push({ date: s.day, type: 'hrv_ms', value: s.average_hrv });
    if (s.lowest_heart_rate) metrics.push({ date: s.day, type: 'resting_hr', value: s.lowest_heart_rate });
  }
  const ex = new Map<string, number>();
  for (const w of await get('workout')) ex.set(w.day, (ex.get(w.day) ?? 0) + (Date.parse(w.end_datetime) - Date.parse(w.start_datetime)) / 60000);
  for (const [d, v] of ex) metrics.push({ date: d, type: 'exercise_min', value: Math.round(v) });
  return { metrics, bps: [] as BP[] };
}

async function whoop(tok: string, since: Date) {
  const h = { Authorization: `Bearer ${tok}` };
  const get = async (p: string) => (await (await fetch(`https://api.prod.whoop.com/developer/v2/${p}?start=${since.toISOString()}&limit=25`, { headers: h })).json()).records ?? [];
  const metrics: Metric[] = [];
  for (const r of await get('recovery')) {
    const d = day(new Date(r.created_at));
    if (r.score?.resting_heart_rate) metrics.push({ date: d, type: 'resting_hr', value: r.score.resting_heart_rate });
    if (r.score?.hrv_rmssd_milli) metrics.push({ date: d, type: 'hrv_ms', value: Math.round(r.score.hrv_rmssd_milli) });
  }
  for (const s of await get('activity/sleep')) {
    if (s.nap) continue;
    const st = s.score?.stage_summary;
    if (st) metrics.push({ date: day(new Date(s.end)), type: 'sleep_hours', value: Math.round(((st.total_in_bed_time_milli - st.total_awake_time_milli) / 3600000) * 10) / 10 });
  }
  const ex = new Map<string, number>();
  for (const w of await get('activity/workout')) { const d = day(new Date(w.start)); ex.set(d, (ex.get(d) ?? 0) + (Date.parse(w.end) - Date.parse(w.start)) / 60000); }
  for (const [d, v] of ex) metrics.push({ date: d, type: 'exercise_min', value: Math.round(v) });
  const body = await (await fetch('https://api.prod.whoop.com/developer/v2/user/measurement/body', { headers: h })).json();
  if (body?.weight_kilogram) metrics.push({ date: day(new Date()), type: 'weight_kg', value: Math.round(body.weight_kilogram * 10) / 10 });
  return { metrics, bps: [] as BP[] };
}

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const u = await userClient(req); if (u instanceof Response) return u;
  const { provider } = await req.json();
  const p = PROVIDERS.find((x) => x.id === provider);
  if (!p || p.availability !== 'oauth' || !credentials(p)) return json({ error: 'not_available' }, 400);

  const admin = adminClient();
  const { data: t } = await admin.from('integration_tokens').select('*').eq('user_id', u.userId).eq('provider', provider).maybeSingle();
  if (!t) return json({ error: 'not_connected' }, 400);
  try {
    const tok = await refresh(provider, t);
    if (tok.access_token !== t.access_token) await admin.from('integration_tokens').update({ ...tok, updated_at: new Date().toISOString() }).eq('user_id', u.userId).eq('provider', provider);
    const since = new Date(Date.now() - 30 * 86400000);
    const fetcher = { withings, oura, whoop }[provider as 'withings' | 'oura' | 'whoop'];
    const { metrics, bps } = await fetcher(tok.access_token, since);
    if (metrics.length) {
      const rows = metrics.map((m) => ({ ...m, user_id: u.userId, source: provider }));
      const { error } = await admin.from('health_metrics').upsert(rows, { onConflict: 'user_id,date,type,source' });
      if (error) throw error;
    }
    if (bps.length) {
      const rows = bps.map((b) => ({ ...b, user_id: u.userId, source: provider, period: periodForDate(new Date(b.measured_at)), symptoms: [] }));
      const { error } = await admin.from('bp_readings').upsert(rows, { onConflict: 'user_id,source,measured_at' });
      if (error) throw error;
    }
    await admin.from('integration_connections').update({ last_sync_at: new Date().toISOString(), status: 'connected', last_error: null }).eq('user_id', u.userId).eq('provider', provider);
    return json({ ok: true, metrics: metrics.length, readings: bps.length });
  } catch (e) {
    console.error(e);
    await admin.from('integration_connections').update({ status: 'error', last_error: String(e).slice(0, 200) }).eq('user_id', u.userId).eq('provider', provider);
    return json({ error: 'sync_failed' }, 500);
  }
});
