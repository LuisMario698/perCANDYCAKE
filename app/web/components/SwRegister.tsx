"use client";

import { useEffect } from "react";

export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    const hadController = Boolean(sw.controller);
    let reloading = false;

    // En la primera visita la página carga sus archivos antes de que el SW exista: se los pasamos para que los guarde.
    const warm = () =>
      sw.ready
        .then((reg) => reg.active?.postMessage({ type: "warm", urls: performance.getEntriesByType("resource").map((e) => e.name) }))
        .catch(() => {});

    const onControllerChange = () => {
      // Si ya existía un SW previo y tomó control una versión nueva (p. ej. cc-v7), recargamos una sola vez para mostrar el HTML nuevo al instante.
      if (hadController) {
        if (!reloading) {
          reloading = true;
          window.location.reload();
        }
        return;
      }
      warm();
    };

    sw.addEventListener("controllerchange", onControllerChange);
    sw.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        reg?.update?.().catch?.(() => {});
        return warm();
      })
      .catch(() => {});
    return () => sw.removeEventListener("controllerchange", onControllerChange);
  }, []);
  return null;
}
