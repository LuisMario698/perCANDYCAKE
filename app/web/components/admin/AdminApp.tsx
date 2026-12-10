"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { usePoll } from "@/lib/use-poll";
import { ComandaBoard } from "../comandas/ComandaBoard";
import { IconArrowRight, IconCalendar, IconExternal, IconReceipt, IconSettings, IconUsers, IconUtensils } from "../Icons";
import { GlassActionToast } from "../LiquidGlassFeedback";
import { useOnline } from "../OfflineNotice";
import { AdminShellSkeleton } from "../Skeleton";
import { Login } from "./Login";
import { MenuTab } from "./MenuTab";
import { QueueTab } from "./QueueTab";
import { ReservationsTab } from "./ReservationsTab";
import { SettingsTab } from "./SettingsTab";

type Tab = "queue" | "orders" | "reservations" | "menu" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "queue", label: "Fila" },
  { id: "orders", label: "Comandas" },
  { id: "reservations", label: "Reservas" },
  { id: "menu", label: "Menú" },
  { id: "settings", label: "Ajustes" },
];

type Summary = {
  queue_active: number;
  orders_active: number;
  orders_new: number;
  reservations_pending: number;
};

function TabIcon({ id }: { id: Tab }) {
  if (id === "queue") return <IconUsers size={18} />;
  if (id === "orders") return <IconReceipt size={18} />;
  if (id === "reservations") return <IconCalendar size={18} />;
  if (id === "menu") return <IconUtensils size={18} />;
  return <IconSettings size={18} />;
}

/** Envuelve una llamada al API: si la sesión venció, regresa al inicio de sesión. */
export type Guard = <T>(p: Promise<T>) => Promise<T>;

export function AdminApp() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("queue");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [netDown, setNetDown] = useState(false);
  const [welcomeToast, setWelcomeToast] = useState<string | null>(null);
  const online = useOnline();
  const offline = !online || netDown;

  useEffect(() => {
    if (!welcomeToast) return;
    const timer = setTimeout(() => setWelcomeToast(null), 2800);
    return () => clearTimeout(timer);
  }, [welcomeToast]);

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

  const loadSummary = useCallback(() => {
    if (!email || offline) return;
    api
      .get<Summary>("/api/admin/summary")
      .then(setSummary)
      .catch(() => {});
  }, [email, offline]);
  usePoll(loadSummary, 6000, Boolean(email) && !offline);

  if (email === undefined) return <AdminShellSkeleton mode="admin" />;
  if (email === null)
    return (
      <Login
        offline={offline}
        onIn={(e) => {
          setNetDown(false);
          setEmail(e);
          setWelcomeToast(e);
        }}
      />
    );

  const tabBadge = (id: Tab) => {
    if (!summary) return 0;
    if (id === "queue") return summary.queue_active;
    if (id === "orders") return summary.orders_active;
    if (id === "reservations") return summary.reservations_pending;
    return 0;
  };

  return (
    <div className="admin-shell">
      {welcomeToast && <GlassActionToast position="top" title="Sesión iniciada" subtitle={welcomeToast} />}
      <aside className="admin-sidebar" aria-label="Navegación principal">
        <div className="admin-side-brand">
          <img src="/img/logo-on-brown.png" alt="Candy Cake" width={144} height={32} className="admin-logo" />
          <span className="admin-side-tag">Operación & Administración</span>
        </div>

        <Link href="/comandas" className={`admin-kds-launcher${summary?.orders_new ? " has-new" : ""}`}>
          <span className="admin-kds-ico">
            <IconReceipt size={18} />
            {(summary?.orders_active ?? 0) > 0 && <span className="live-dot" aria-hidden="true" />}
          </span>
          <span className="admin-kds-copy">
            <strong>Panel de Comandas</strong>
            <small>{summary?.orders_active ? `${summary.orders_active} activas en cocina` : "Abrir monitor de pedidos"}</small>
          </span>
          <IconArrowRight size={15} />
        </Link>

        <nav className="admin-side-nav" aria-label="Secciones del panel">
          {TABS.map((t) => {
            const count = tabBadge(t.id);
            return (
              <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
                <TabIcon id={t.id} />
                <span>{t.label}</span>
                {count > 0 && <span className="nav-badge">{count}</span>}
              </button>
            );
          })}
        </nav>

        <div className="admin-side-foot">
          <Link href="/" className="admin-public-link" target="_blank" rel="noopener">
            <span>Ver menú público</span>
            <IconExternal size={14} />
          </Link>
          <p className="admin-side-email" title={email}>
            {email}
          </p>
        </div>
      </aside>

      <div className="admin-body">
        <header className="admin-bar liquid-glass-dark">
          <img src="/img/logo-on-brown.png" alt="Candy Cake" width={126} height={28} className="admin-logo" />
          <div className="admin-bar-actions">
            <Link href="/comandas" className={`admin-bar-kds${summary?.orders_new ? " has-new" : ""}`}>
              <IconReceipt size={15} />
              <span>Comandas</span>
              {(summary?.orders_active ?? 0) > 0 && <strong className="admin-bar-badge">{summary!.orders_active}</strong>}
            </Link>
            <Link href="/" className="admin-bar-link" target="_blank" rel="noopener" aria-label="Menú público">
              <IconExternal size={15} />
            </Link>
          </div>
        </header>

        {offline && (
          <p className="offline-notice" role="status">
            Sin conexión. Los botones se activan cuando vuelva la red.
          </p>
        )}

        <main className="admin-main" key={tab}>
          {tab === "queue" && <QueueTab guard={guard} offline={offline} />}
          {tab === "orders" && <ComandaBoard guard={guard} offline={offline} />}
          {tab === "reservations" && <ReservationsTab guard={guard} offline={offline} />}
          {tab === "menu" && <MenuTab guard={guard} offline={offline} />}
          {tab === "settings" && <SettingsTab guard={guard} offline={offline} email={email} onOut={() => setEmail(null)} />}
        </main>
      </div>

      <nav className="admin-bottom-nav liquid-glass-bar" aria-label="Secciones del panel (móvil)">
        {TABS.map((t) => {
          const count = tabBadge(t.id);
          return (
            <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
              <span className="admin-bnav-ico">
                <TabIcon id={t.id} />
                {count > 0 && <span className="bnav-dot">{count}</span>}
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
