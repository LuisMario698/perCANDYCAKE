// Decide cómo responde el service worker a cada petición. Script clásico: lo carga sw.js con importScripts.
self.strategyFor = function strategyFor(url, method, mode) {
  if (self.location && url.origin !== self.location.origin) return "ignore";
  if (method !== "GET") return "network-only";
  var p = url.pathname;
  if (p === "/api/menu" || p === "/api/config") return "stale-while-revalidate";
  if (p.indexOf("/api/") === 0) return "network-only";
  if (p.indexOf("/_next/static/") === 0 || p.indexOf("/img/") === 0 || p.indexOf("/icons/") === 0) return "cache-first";
  return "network-first";
};

// Lo que se guarda al instalar: páginas base y los datos del menú, para que el menú abra sin red desde la primera visita.
self.PRECACHE = {
  pages: ["/", "/reservar", "/fila", "/fila/estado", "/pedido", "/offline", "/admin", "/comandas"],
  data: ["/api/menu", "/api/config"],
};
