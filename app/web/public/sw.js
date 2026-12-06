// Service worker de Candy Cake (clientes y staff). Las reglas viven en sw-strategy.js (probadas con Vitest).
importScripts("/sw-strategy.js");

var VERSION = "cc-v1";
var PAGES = VERSION + "-pages";
var ASSETS = VERSION + "-assets";
var DATA = VERSION + "-data";
var SHELL = ["/", "/reservar", "/fila", "/fila/estado", "/offline", "/admin"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(PAGES)
      .then(function (c) {
        return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
      })
      .then(function () { return self.skipWaiting(); }),
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k.indexOf(VERSION) !== 0; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); }),
  );
});

function put(cacheName, req, res) {
  if (res && res.ok && res.type === "basic") {
    var copy = res.clone();
    caches.open(cacheName).then(function (c) { c.put(req, copy); });
  }
  return res;
}

function networkFirst(req) {
  return fetch(req)
    .then(function (res) { return put(PAGES, req, res); })
    .catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        return hit || caches.match("/offline");
      });
    });
}

function cacheFirst(req) {
  return caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (res) { return put(ASSETS, req, res); });
  });
}

function staleWhileRevalidate(event) {
  var req = event.request;
  var update = fetch(req).then(function (res) { return put(DATA, req, res); });
  event.waitUntil(update.catch(function () {}));
  return caches.match(req).then(function (hit) { return hit || update; });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  var how = self.strategyFor(new URL(req.url), req.method, req.mode);
  if (how === "network-first") event.respondWith(networkFirst(req));
  else if (how === "cache-first") event.respondWith(cacheFirst(req));
  else if (how === "stale-while-revalidate") event.respondWith(staleWhileRevalidate(event));
  // "network-only" e "ignore": el navegador sigue su camino normal.
});
