/* SMART WEALTH — service worker: التطبيق يشتغل أوفلاين، وبيجيب أي تحديث جديد على طول */
var CACHE = 'smartwealth-v3';
var ASSETS = [
  './',
  './index.html',
  './styles.css?v=2',
  './parser.js?v=2',
  './app.js?v=2',
  './views.js?v=2',
  './sheets.js?v=2',
  './ui.js?v=2',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // الشبكة الأول (عشان أي تعديل يوصل فورًا)، والكاش لو مفيش نت
  // no-store على الصفحة نفسها عشان كاش المتصفح ما يخليش نسخة قديمة
  var opts = req.mode === 'navigate' ? { cache: 'no-store' } : undefined;
  e.respondWith(
    fetch(req, opts).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});
