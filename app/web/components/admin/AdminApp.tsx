"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { usePoll } from "@/lib/use-poll";
import { useOnline } from "../OfflineNotice";
import { Login } from "./Login";
import { MenuTab } from "./MenuTab";
import { QueueTab } from "./QueueTab";
import { SettingsTab } from "./SettingsTab";

type Tab = "queue" | "menu" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "queue", label: "Fila" },
  { id: "menu", label: "Menú" },
  { id: "settings", label: "Ajustes" },
];

/** Envuelve una llamada al API: si la sesión venció, regresa al inicio de sesión. */
export type Guard = <T>(p: Promise<T>) => Promise<T>;

export function AdminApp() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("queue");
  const [netDown, setNetDown] = useState(false);
  const online = useOnline();
  const offline = !online || netDown;

  useEffect(() => {
    api
      .get<{ email: string }>("/api/admin/me")
      .then((r) => setEmail(r.email))
      .catch((e) => {
        if (e instanceof ApiError && e.offline) setNetDown(true);
        setEmail(null);
      });
  }, []);

  const guard: Guard = useCallback(async (p) => {
    try {
      const r = await p;
      setNetDown(false);
      return r;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && e.body.error === "unauthorized") setEmail(null);
      if (e instanceof ApiError && e.offline) setNetDown(true);
      throw e;
    }
  }, []);

  // Si una llamada falló por red, probamos cada 5 s hasta que vuelva (el navegador no siempre avisa con "online").
  // También en la pantalla de entrada: si la sesión seguía viva, entra directo; si no, se habilita "Entrar".
  const ping = useCallback(() => {
    api
      .get<{ email: string }>("/api/admin/me")
      .then((r) => {
        setNetDown(false);
        setEmail(r.email);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.offline) return;
        setNetDown(false);
        if (e instanceof ApiError && e.status === 401) setEmail(null);
      });
  }, []);
  usePoll(ping, 5000, netDown);

  if (email === undefined) return <main className="admin-shell" aria-busy="true" />;
  if (email === null) return <Login offline={offline} onIn={(e) => { setNetDown(false); setEmail(e); }} />;

  return (
    <div className="admin-shell">
      <header className="admin-bar">
        <img src="/img/logo-on-brown.png" alt="Candy Cake" width={132} height={30} className="admin-logo" />
        <nav className="admin-tabs" aria-label="Secciones del panel">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      {offline && (
        <p className="offline-notice" role="status">
          Sin conexión. Los botones se activan cuando vuelva la red.
        </p>
      )}
      <main className="admin-main">
        {tab === "queue" && <QueueTab guard={guard} offline={offline} />}
        {tab === "menu" && <MenuTab guard={guard} offline={offline} />}
        {tab === "settings" && <SettingsTab guard={guard} offline={offline} email={email} onOut={() => setEmail(null)} />}
      </main>
    </div>
  );
}
