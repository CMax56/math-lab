/* Math Lab service worker: offline cache for same-origin files only.
 * Bump VERSION whenever app files change so phones pick up the update. */
var VERSION = 'mathlab-v12';

var CORE = [
  './',
  'index.html',
  'manifest.json',
  'css/styles.css',
  'js/mathcheck.js',
  'js/store.js',
  'js/figures.js',
  'js/app.js',
  'icons/icon.svg',
  'content/app.json',
  'content/cheatsheet.json',
  'content/units/makeup-transversal.json',
  'content/units/makeup-linear-forms.json',
  'content/units/makeup-quotient.json',
  'content/units/linear.json',
  'content/units/systems.json',
  'content/units/quadratics.json',
  'content/units/exponent-rules.json',
  'content/units/factoring-gcf.json',
  'content/units/foundations.json',
  'content/units/parallel-perpendicular.json',
  'content/units/transversals.json',
  'content/units/congruence.json',
  'content/units/triangle-relationships.json',
  'content/units/quadrilaterals-polygons.json',
  'content/units/transformations.json',
  'content/units/similarity.json',
  'content/units/right-triangles.json',
  'content/units/circles.json',
  'content/units/area-volume.json'
];

// PNG icons are made by tools/make_icons.py; cache them if present, skip if not.
var OPTIONAL = [
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return cache.addAll(CORE).then(function () {
        return Promise.all(OPTIONAL.map(function (u) { return cache.add(u).catch(function () {}); }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch other sites
  // Lesson videos: let the browser fetch them directly (iPhone Safari needs range requests); never cache.
  if (url.pathname.indexOf('/videos/') !== -1) return;

  // Content JSON: try the network first so edited units show up, fall back to cache offline.
  if (url.pathname.indexOf('/content/') !== -1 && url.pathname.slice(-5) === '.json') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  // App shell: cache first, then network (and remember it).
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      });
    })
  );
});
