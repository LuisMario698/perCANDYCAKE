// Service worker de Candy Cake (clientes y staff). Las reglas viven en sw-strategy.js (probadas con Vitest).
importScripts("/sw-strategy.js");

var VERSION = "cc-v9";
var PAGES = VERSION + "-pages";
var ASSETS = VERSION + "-assets";
var DATA = VERSION + "-data";

function addAll(cacheName, urls) {
  return caches.open(cacheName).then(function (c) {
    return Promise.all(urls.map(function (u) { return c.add(u).catch(function () { }); }));
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    Promise.all([addAll(PAGES, self.PRECACHE.pages), addAll(DATA, self.PRECACHE.data)]).then(function () {
      return self.skipWaiting();
    }),
  );
});

// La primera visita carga sus archivos antes de que el SW tome control; la página le pasa la lista para guardarlos.
self.addEventListener("message", function (event) {
  var msg = event.data;
  if (!msg || msg.type !== "warm" || !Array.isArray(msg.urls)) return;
  var assets = [];
  msg.urls.forEach(function (u) {
    var url;
    try { url = new URL(u); } catch (e) { return; }
    if (self.strategyFor(url, "GET") === "cache-first") assets.push(url.pathname + url.search);
  });
  event.waitUntil(
    Promise.all(
      assets.map(function (u) {
        return caches.match(u).then(function (hit) { return hit || addAll(ASSETS, [u]); });
      }),
    ),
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
  var netReq = req;
  try {
    netReq = new Request(req, { cache: "no-cache" });
  } catch (e) {}
  var net = fetch(netReq).then(function (res) { return put(PAGES, req, res); });
  return caches.match(req, { ignoreSearch: true }).then(function (cached) {
    if (!cached) {
      return net.catch(function () { return caches.match("/offline"); });
    }
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          resolve(cached);
        }
      }, 2200);
      net
        .then(function (res) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(res);
          }
        })
        .catch(function () {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(cached);
          }
        });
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
  var netReq = req;
  try {
    netReq = new Request(req, { cache: "no-cache" });
  } catch (e) {}
  var update = fetch(netReq).then(function (res) {
    put(DATA, req, res);
    if (res && res.ok && self.clients && self.clients.matchAll) {
      var clone = res.clone();
      var pathname = new URL(req.url).pathname;
      clone
        .json()
        .then(function (payload) {
          return self.clients.matchAll({ type: "window" }).then(function (list) {
            list.forEach(function (client) {
              client.postMessage({ type: "sw-data-fresh", path: pathname, data: payload });
            });
          });
        })
        .catch(function () {});
    }
    return res;
  });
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
