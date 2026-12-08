// Sender push-påmindelser (måling + medicin) via Web Push. Kaldes hvert 5. minut af pg_cron.
// Kræver secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...) og CRON_SECRET.
import webpush from 'npm:web-push@3';
import { adminClient, json } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return json({ error: 'forbidden' }, 403);
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  const admin = adminClient();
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
      const { error } = await admin.from('reminder_log').insert({ user_id: s.user_id, key: d.key });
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
