// Con internet prende sempre la versione nuova; senza, usa quella salvata.
const CACHE = 'lampo-7';
const FILES = ['./', 'style.css', 'installa.js', 'domande.js', 'voci.js', 'gioco.js', 'manifest.webmanifest',
  'fonts/lilita.woff2', 'fonts/inter.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lampo-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.url.includes('/voci/')) {   // audio: mai modificati, quindi prima quelli salvati
    e.respondWith(caches.open('voci-lampo').then(async c => {
      const hit = await c.match(r.url); if (hit) return hit;
      const res = await fetch(r.url); if (res.ok) c.put(r.url, res.clone()); return res;
    }));
    return;
  }
  const net = fetch(r.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(r, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' && await caches.match('./'));
    if (!saved) return net;
    const slow = new Promise(ok => setTimeout(() => ok(saved), 2000));
    return Promise.race([net.catch(() => saved), slow]);
  })());
});
