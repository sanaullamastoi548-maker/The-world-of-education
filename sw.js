/* Roz Kids Learning — service worker (offline app shell) */
var CACHE = 'roz-kids-v1';
var CORE = ['./class-one.html', './manifest.json', './icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  /* Never cache POSTs (admission/attendance/quiz/certificate) — page queues them offline */
  if (e.request.method !== 'GET') return;
  /* Never cache Apps Script verify/report calls */
  if (url.hostname.indexOf('script.google.com') !== -1) return;

  if (e.request.mode === 'navigate') {
    /* Network-first for the page so updates arrive; offline falls back to cache */
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./class-one.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./class-one.html', { ignoreSearch: true });
      })
    );
    return;
  }

  /* Cache-first for same-origin assets (lesson images/audio already visited) */
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(e.request).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
          }
          return res;
        });
      })
    );
  }
});
