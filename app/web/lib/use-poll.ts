"use client";

import { useEffect, useRef } from "react";

/**
 * Ejecuta `fn` de inmediato al activarse, cada `ms`, al enfocar la ventana/pestaña
 * y al recibir avisos locales por BroadcastChannel; evita llamadas solapadas.
 */
export function usePoll(fn: () => unknown, ms: number, active: boolean) {
  const ref = useRef(fn);
  ref.current = fn;

  useEffect(() => {
    if (!active) return;
    let inFlight = false;
    let cancelled = false;

    const run = () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      Promise.resolve()
        .then(() => ref.current())
        .catch(() => {})
        .finally(() => {
          inFlight = false;
        });
    };

    const tick = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        run();
      }
    };

    // Disparo inmediato al activar para no esperar el primer intervalo completo.
    run();

    const id = window.setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    window.addEventListener("online", tick);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("cc_live_sync");
        channel.onmessage = tick;
      }
    } catch {}

    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
      window.removeEventListener("online", tick);
      try {
        channel?.close();
      } catch {}
    };
  }, [ms, active]);
}
