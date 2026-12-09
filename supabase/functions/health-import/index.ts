// Modtager Apple Health-data fra en iOS-genvej (Genveje-appen).
// Godkendelse: personlig nøgle i "Authorization: Bearer plh_…" (oprettes i appen under Integrationer).
import { json, preflight, adminClient } from '../_shared/http.ts';
import { toMetrics } from '../_shared/healthImport.ts';

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const tok = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!/^plh_[a-f0-9]{64}$/.test(tok)) return json({ error: 'unauthorized' }, 401);
  const admin = adminClient();
  const { data: row } = await admin.from('health_import_tokens').select('user_id').eq('token_hash', await sha256(tok)).maybeSingle();
  if (!row) return json({ error: 'unauthorized' }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const { date, metrics } = toMetrics(body);
  // Uden helbredsværdier: kun feltnavne og typer, så fejl i genvejen kan findes.
  const received = Object.fromEntries(Object.entries(body ?? {}).map(([k, v]) => [k, Array.isArray(v) ? 'array' : typeof v]));
  if (!metrics.length) console.warn('health-import: ingen gyldige værdier', JSON.stringify(received));
  if (metrics.length) {
    const { error } = await admin.from('health_metrics').upsert(metrics.map((m) => ({ ...m, user_id: row.user_id, source: 'apple_health' })), { onConflict: 'user_id,date,type,source' });
    if (error) { console.error(error); return json({ error: 'save_failed' }, 500); }
  }
  const now = new Date().toISOString();
  await admin.from('health_import_tokens').update({ last_used_at: now }).eq('user_id', row.user_id);
  await admin.from('integration_connections').upsert({ user_id: row.user_id, provider: 'apple_health', status: 'connected', last_sync_at: now, last_error: null }, { onConflict: 'user_id,provider' });
  // Kort svar, som genvejen kan vise.
  return json({ ok: metrics.length > 0, date, saved: metrics.map((m) => `${m.type}=${m.value}`), received,
    ...(metrics.length ? {} : { hint: 'Ingen gyldige værdier. Tjek at feltet hedder "steps" og er sat til variablen Statistik.' }) });
});
