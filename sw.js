/* الشرشابي — service worker: offline shell + fresh data */
const CACHE = 'elsharabasy-v10';
const SHELL = [
  './',
  './index.html',
  './main.css',
  './app.js',
  './i18n.js',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './cairo-arabic-PWNICP73.woff2',
  './cairo-latin-KQSTBPVI.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase etc. stays network-only

  // التنقل: من الشبكة، ولو مفيش نت افتح القشرة المحفوظة
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  // الأسعار والمنتجات: شبكة الأول (محتوى طازة) وبعدين الكاش
  if (url.pathname.endsWith('/data.json')) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }

  // باقي الملفات: من الكاش فورًا مع تحديث في الخلفية
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
