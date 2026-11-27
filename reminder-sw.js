/* Daily study reminder, imported into the Workbox service worker (vite.config.ts `importScripts`).
 * Periodic Background Sync wakes this on installed Chrome/Edge apps; the page keeps the state
 * (time, last study day, message) in Cache Storage. Notification clicks open the roadmap. */
const REMINDER_CACHE = 'cthsk-reminder';
const STATE_URL = new URL('__reminder-state', self.registration.scope).href;
const NOTIFIED_URL = new URL('__reminder-notified', self.registration.scope).href;

const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function checkReminder() {
  const cache = await caches.open(REMINDER_CACHE);
  const res = await cache.match(STATE_URL);
  if (!res) return;
  const state = await res.json();
  const now = new Date();
  const today = localDay(now);
  const [h, m] = String(state.time || '20:00').split(':').map(Number);
  if (!state.enabled || state.lastDay === today || now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  const last = await cache.match(NOTIFIED_URL);
  if (last && (await last.text()) === today) return;
  await cache.put(NOTIFIED_URL, new Response(today));
  await self.registration.showNotification(state.title, {
    body: state.body,
    icon: new URL('icons/icon-192.png', self.registration.scope).href,
    badge: new URL('icons/icon-192.png', self.registration.scope).href,
    tag: 'cthsk-reminder',
    data: { url: state.url || new URL('lo-trinh', self.registration.scope).href },
  });
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'cthsk-reminder') event.waitUntil(checkReminder());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => 'focus' in c);
      return open ? open.navigate(url).then((c) => (c || open).focus()) : self.clients.openWindow(url);
    }),
  );
});
