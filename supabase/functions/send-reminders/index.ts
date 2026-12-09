// Sender push-påmindelser (måling + medicin) via Web Push. Kaldes hvert 5. minut af pg_cron.
// Ingen manuelle secrets: cron-hemmeligheden ligger i databasen (app_private.app_secrets), og VAPID-nøglerne
// genereres her første gang og gemmes samme sted. Env-variablerne bruges, hvis de er sat.
import webpush from 'npm:web-push@3';
import { adminClient, json } from '../_shared/http.ts';

Deno.serve(async (req) => {
  const admin = adminClient();
  const secret = async (name: string) => (await admin.rpc('app_secret_get', { p_name: name })).data as string | null;
  const cronSecret = Deno.env.get('CRON_SECRET') ?? await secret('cron_secret');
  const given = req.headers.get('x-cron-secret');
  if (!cronSecret || !given || given !== cronSecret) return json({ error: 'forbidden' }, 403);

  // Nøgleparret gemmes samlet (atomisk), så offentlig og privat nøgle altid passer sammen.
  let pub = Deno.env.get('VAPID_PUBLIC_KEY') ?? null, priv = Deno.env.get('VAPID_PRIVATE_KEY') ?? null;
  if (!pub || !priv) {
    let stored = await secret('vapid');
    if (!stored) stored = (await admin.rpc('app_secret_set_if_absent', { p_name: 'vapid', p_value: JSON.stringify(webpush.generateVAPIDKeys()) })).data as string;
    if (!stored) return json({ error: 'vapid_unavailable' }, 500);
    ({ publicKey: pub, privateKey: priv } = JSON.parse(stored));
  }
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'https://ktnedergaard-tech.github.io/PressureLife/', pub!, priv!);
  const { data: subs } = await admin.from('push_subscriptions').select('*');
  let sent = 0;
  for (const s of subs ?? []) {
    const local = new Date(Date.now() + s.tz_offset_min * 60000);
    const hhmm = local.toISOString().slice(11, 16);
    const today = local.toISOString().slice(0, 10);
    const inWindow = (t: string) => { const [h, m] = t.split(':').map(Number); const [H, M] = hhmm.split(':').map(Number); const d = H * 60 + M - (h * 60 + m); return d >= 0 && d < 5; };
    const { data: profile } = await admin.from('profiles').select('reminder_times').eq('user_id', s.user_id).maybeSingle();
    const { data: meds } = await admin.from('medications').select('id,name,dose,times').eq('user_id', s.user_id).eq('active', true).eq('reminders', true);
    const due: { key: string; title: string; body: string; url: string }[] = [];
    for (const t of profile?.reminder_times ?? []) if (inWindow(t)) due.push({ key: `bp-${today}-${t}`, title: 'PressureLife', body: 'Tid til blodtryksmåling 🩺', url: '/measure' });
    for (const m of meds ?? []) for (const t of m.times ?? []) if (inWindow(t)) due.push({ key: `med-${m.id}-${today}-${t}`, title: 'Medicin', body: `${m.name} ${m.dose}`, url: '/medications' });
    for (const d of due) {
      const { error } = await admin.from('reminder_log').insert({ user_id: s.user_id, key: `${d.key}-${s.id}` }); // pr. enhed
      if (error) continue; // allerede sendt
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(d));
        sent++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
      }
    }
  }
  return json({ sent });
});
