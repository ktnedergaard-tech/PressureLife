// Påmindelser:
//  1) Web Push (server → enhed) når backend og VAPID-nøgle er konfigureret. Virker på iPhone når appen er
//     føjet til hjemmeskærmen (iOS 16.4+), også når appen er lukket.
//  2) Lokal planlægning mens appen er åben (fallback / lokal tilstand).
import { useEffect } from 'react';
import { supabase } from './supabase';
import { VAPID_PUBLIC_KEY } from './config';
import { useMeds, useProfile } from '@/data/hooks';

export const notificationsSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

function b64ToU8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

// Offentlig VAPID-nøgle: build-variabel, ellers hentet fra databasen (genereres af send-reminders).
let vapidCache: string | null | undefined;
export async function getVapidKey(): Promise<string | null> {
  if (VAPID_PUBLIC_KEY) return VAPID_PUBLIC_KEY;
  if (vapidCache !== undefined) return vapidCache;
  if (!supabase) return (vapidCache = null);
  const { data } = await supabase.rpc('vapid_public_key');
  return (vapidCache = (data as string | null) ?? null);
}

export async function enableNotifications(): Promise<'granted' | 'denied' | 'unsupported' | 'push-registered'> {
  if (!notificationsSupported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  const vapid = await getVapidKey();
  if (supabase && vapid && 'PushManager' in window) {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(vapid) }));
    const j = sub.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert({
      endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, tz_offset_min: -new Date().getTimezoneOffset(),
    }, { onConflict: 'endpoint' });
    if (!error) { localStorage.setItem('pl.push', sub.endpoint); return 'push-registered'; }
  }
  return 'granted';
}

async function show(title: string, body: string, url: string) {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) reg.showNotification(title, { body, icon: `${import.meta.env.BASE_URL}icon-192.png`, badge: `${import.meta.env.BASE_URL}icon-192.png`, data: { url }, tag: url + body });
  else new Notification(title, { body });
}

/** Lokal planlægger: tjekker hvert minut mens appen er åben. */
export function useReminderScheduler() {
  const { profile } = useProfile();
  const { data: meds } = useMeds();
  useEffect(() => {
    if (!notificationsSupported() || Notification.permission !== 'granted') return;
    // Allerede tilladt, men ikke tilmeldt server-push (fx fra før push var sat op): tilmeld stille i baggrunden.
    if (supabase && !localStorage.getItem('pl.push')) enableNotifications().catch(() => {});
    if (localStorage.getItem('pl.push')) return; // server-push håndterer det
    const tick = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const day = now.toDateString();
      const fire = (key: string, title: string, body: string, url: string) => {
        const k = `pl.notified.${day}.${key}`;
        if (localStorage.getItem(k)) return;
        localStorage.setItem(k, '1');
        show(title, body, url);
      };
      for (const t of profile?.reminder_times ?? []) if (t === hhmm) fire(`bp-${t}`, 'PressureLife', document.documentElement.lang === 'da' ? 'Tid til blodtryksmåling 🩺' : 'Time to measure your blood pressure 🩺', '/measure');
      for (const m of meds ?? []) if (m.active && m.reminders) for (const t of m.times) if (t === hhmm) fire(`med-${m.id}-${t}`, m.name, m.dose, '/medications');
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [profile, meds]);
}
