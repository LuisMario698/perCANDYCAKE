"use client";

import { useEffect } from "react";

export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    // En la primera visita la página carga sus archivos antes de que el SW exista: se los pasamos para que los guarde.
    const warm = () =>
      sw.ready
        .then((reg) => reg.active?.postMessage({ type: "warm", urls: performance.getEntriesByType("resource").map((e) => e.name) }))
        .catch(() => {});
    // Al tomar control se repite, para incluir los chunks que se cargaron tarde; de ahí en adelante el SW ve cada petición.
    sw.addEventListener("controllerchange", warm);
    sw.register("/sw.js", { scope: "/" }).then(warm).catch(() => {});
    return () => sw.removeEventListener("controllerchange", warm);
  }, []);
  return null;
}
