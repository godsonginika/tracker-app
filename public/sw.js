/* Tracker 2.0.15 — transactional data-layer hardening PWA service worker. */
var VERSION = "tracker-v18";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./fonts/afacad-latin-variable.woff2",
  "./fonts/afacad-latin-ext-variable.woff2",
  "./fonts/manrope-latin-variable.woff2",
  "./fonts/manrope-latin-ext-variable.woff2"
];

self.addEventListener("install", function (event) {
  // First installation can activate normally. Existing installations wait
  // until the user chooses Update now from the in-app notice.
  event.waitUntil(caches.open(VERSION).then(function (cache) { return cache.addAll(SHELL); }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.indexOf("tracker-v") === 0 && key !== VERSION;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  var sameOrigin = url.origin === self.location.origin;
  var isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!sameOrigin && !isFont) return;

  if (sameOrigin && request.mode === "navigate") {
    event.respondWith(fetch(request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(VERSION).then(function (cache) {
          cache.put(request, copy);
          cache.put("./index.html", response.clone());
        });
        return response;
      }
      return caches.match(request).then(function (cached) { return cached || caches.match("./index.html") || response; });
    }).catch(function () {
      return caches.match(request).then(function (cached) { return cached || caches.match("./index.html"); });
    }));
    return;
  }

  event.respondWith(fetch(request).then(function (response) {
    if (response && (response.ok || (isFont && response.type === "opaque"))) {
      var copy = response.clone();
      caches.open(VERSION).then(function (cache) { cache.put(request, copy); });
      return response;
    }
    return caches.match(request).then(function (cached) { return cached || response; });
  }).catch(function () {
    return caches.match(request).then(function (cached) {
      return cached || (request.destination === "document" ? caches.match("./index.html") : Promise.reject(new Error("Offline resource unavailable")));
    });
  }));
});
