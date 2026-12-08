/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/functions\//, /^\/auth\//] }));

/** App-sti relativt til SW-scope (virker både på '/' og fx '/PressureLife/'). */
const appUrl = (p: string) => (/^https?:/.test(p) ? p : new URL(p.replace(/^\//, ''), self.registration.scope).href);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const d = event.data?.json() ?? { title: 'PressureLife', body: '' };
  event.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: appUrl('/icon-192.png'), badge: appUrl('/icon-192.png'), data: { url: d.url ?? '/' } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = appUrl(event.notification.data?.url ?? '/');
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { await (c as WindowClient).navigate(url); return (c as WindowClient).focus(); } }
    return self.clients.openWindow(url);
  })());
});
