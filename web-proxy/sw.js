// מאפשר לאתר להיפתח גם כשאין אינטרנט או כשהשרת איטי. תמיד מעדיף את הגרסה החדשה מהרשת.
// שומר רק את קובצי האתר עצמו. בקשות ל-/api/ (שירים, חשבונות) לא עוברות כאן ולא נשמרות.
// לביטול מלא: להחליף את תוכן הקובץ ב-self.addEventListener('activate', () => self.registration.unregister()).
const NAME = 'site-1', WAIT = 4000;
// כבר בביקור הראשון שומרים את הדף ואת הקבצים שהוא טוען
async function first() {
  const r = await fetch('/'), box = await caches.open(NAME);
  if (!r.ok) return;
  await box.put('/', r.clone());
  const files = [...(await r.text()).matchAll(/<(?:script|link)[^>]+(?:src|href)="(\/(?!\/)[^"]+\.(?:js|css)[^"]*)"/g)].map((m) => m[1]);
  await Promise.all(files.map((f) => fetch(f).then((x) => x.ok && box.put(f, x)).catch(() => {})));
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(first().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((all) => Promise.all(all.filter((k) => k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(api|ocr|__shared|link|spotify|privacy|open-spotify)(\/|$)/.test(u.pathname)) return;
  const key = e.request.mode === 'navigate' ? '/' : e.request;
  if (e.request.mode === 'navigate' && u.pathname !== '/') return;
  e.respondWith((async () => {
    const box = await caches.open(NAME);
    const net = fetch(e.request).then((r) => {
      if (r.ok && r.type === 'basic') e.waitUntil(box.put(key, r.clone()));
      return r;
    });
    net.catch(() => {});
    const old = await box.match(key);
    if (!old) return net;
    const slow = new Promise((go) => setTimeout(() => go(old), WAIT));
    return Promise.race([net.then((r) => (r.status >= 500 ? old : r), () => old), slow]);
  })());
});
