// OAuth2-flow for sundhedsintegrationer (Withings, Oura, WHOOP).
// POST {action:'status'|'start'|'disconnect'} kræver bruger-JWT. GET ?code&state er callback fra udbyderen.
import { json, preflight, userClient, adminClient, corsHeaders } from '../_shared/http.ts';
import { PROVIDERS, credentials, callbackUrl, type ProviderId } from '../_shared/providers.ts';

async function exchange(provider: ProviderId, code: string) {
  const p = PROVIDERS.find((x) => x.id === provider)!;
  const c = credentials(p)!;
  const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: callbackUrl(), client_id: c.id, client_secret: c.secret });
  if (provider === 'withings') body.set('action', 'requesttoken');
  const res = await fetch(p.tokenUrl!, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await res.json();
  const t = provider === 'withings' ? data.body : data;
  if (!res.ok || !t?.access_token) throw new Error(`token exchange failed: ${JSON.stringify(data).slice(0, 200)}`);
  return {
    access_token: t.access_token as string,
    refresh_token: (t.refresh_token ?? null) as string | null,
    expires_at: t.expires_in ? new Date(Date.now() + Number(t.expires_in) * 1000).toISOString() : null,
    scope: (t.scope ?? p.scope ?? null) as string | null,
    external_user_id: t.userid ? String(t.userid) : null,
  };
}

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const url = new URL(req.url);

  // --- Callback fra udbyder ---
  if (req.method === 'GET') {
    const code = url.searchParams.get('code'), state = url.searchParams.get('state');
    const admin = adminClient();
    const { data: st } = await admin.from('oauth_states').select('*').eq('state', state ?? '').maybeSingle();
    if (!st) return new Response('Invalid state', { status: 400 });
    await admin.from('oauth_states').delete().eq('state', st.state);
    const back = new URL(st.redirect_to);
    back.searchParams.set('integration', st.provider);
    try {
      if (!code || Date.now() - new Date(st.created_at).getTime() > 15 * 60000) throw new Error('expired');
      const tok = await exchange(st.provider, code);
      await admin.from('integration_tokens').upsert({ user_id: st.user_id, provider: st.provider, ...tok, updated_at: new Date().toISOString() });
      await admin.from('integration_connections').upsert({ user_id: st.user_id, provider: st.provider, status: 'connected', connected_at: new Date().toISOString(), last_error: null }, { onConflict: 'user_id,provider' });
      back.searchParams.set('status', 'ok');
    } catch (e) {
      console.error(e);
      back.searchParams.set('status', 'error');
    }
    return Response.redirect(back.toString(), 302);
  }

  const u = await userClient(req); if (u instanceof Response) return u;
  const { action, provider, redirect_to } = await req.json();

  if (action === 'status') {
    return json(PROVIDERS.map((p) => ({
      id: p.id, availability: p.availability, dataTypes: p.dataTypes, note: p.note ?? null,
      configured: p.availability === 'oauth' ? !!credentials(p) : false,
    })));
  }

  const p = PROVIDERS.find((x) => x.id === provider);
  if (!p) return json({ error: 'unknown_provider' }, 400);

  if (action === 'start') {
    const c = credentials(p);
    if (p.availability !== 'oauth' || !c) return json({ error: 'not_available' }, 400);
    if (typeof redirect_to !== 'string' || !/^https?:\/\//.test(redirect_to)) return json({ error: 'invalid_redirect' }, 400);
    const state = crypto.randomUUID() + crypto.randomUUID();
    await adminClient().from('oauth_states').insert({ state, user_id: u.userId, provider: p.id, redirect_to });
    const a = new URL(p.authorizeUrl!);
    a.searchParams.set('response_type', 'code');
    a.searchParams.set('client_id', c.id);
    a.searchParams.set('redirect_uri', callbackUrl());
    a.searchParams.set('scope', p.scope!);
    a.searchParams.set('state', state);
    return json({ url: a.toString() });
  }

  if (action === 'disconnect') {
    const admin = adminClient();
    await admin.from('integration_tokens').delete().eq('user_id', u.userId).eq('provider', p.id);
    await admin.from('integration_connections').delete().eq('user_id', u.userId).eq('provider', p.id);
    return json({ ok: true });
  }

  return new Response('Bad request', { status: 400, headers: corsHeaders });
});
