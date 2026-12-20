// Offline support: the runtime files are cached after the first visit,
// so the app opens fast and works without signal. The page itself is fetched fresh
// when online, so updates show up straight away.
const CACHE = 'tumbler-v4';
const BIG = ['model/text.json', 'ort/ort.wasm.bundle.min.mjs', 'ort/ort-wasm-simd-threaded.wasm'];

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const path = new URL(req.url).pathname;
  // The page keeps its own copy of the model; don't store a second 23 MB copy here.
  if (path.endsWith('.onnx')) return;
  const big = BIG.some(b => path.endsWith(b)) || path.includes('/icons/');
  if (big) {
    // cache first
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await c.put(req, res.clone());
      return res;
    }));
  } else {
    // network first (skipping the browser's HTTP cache so updates show at once),
    // fall back to cache when offline
    // (clone right away: the body is gone once the page starts reading it)
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
  }
});
