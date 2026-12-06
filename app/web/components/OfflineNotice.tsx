"use client";

import { useEffect, useState } from "react";
import { useLang } from "./LangProvider";

/** Franja visible cuando el navegador no tiene red, o cuando la última consulta falló por red. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function OfflineNotice({ show }: { show: boolean }) {
  const { t } = useLang();
  if (!show) return null;
  return (
    <p className="offline-notice" role="status">
      {t("offline.banner")}
    </p>
  );
}
