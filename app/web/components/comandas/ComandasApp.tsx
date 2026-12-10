"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { usePoll } from "@/lib/use-poll";
import { Login } from "../admin/Login";
import type { Guard } from "../admin/AdminApp";
import { IconExternal, IconSettings, IconUsers } from "../Icons";
import { GlassActionToast } from "../LiquidGlassFeedback";
import { useOnline } from "../OfflineNotice";
import { AdminShellSkeleton } from "../Skeleton";
import { ComandaBoard } from "./ComandaBoard";

export function ComandasApp() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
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

  if (email === undefined) return <AdminShellSkeleton mode="kds" />;
  if (email === null)
    return (
      <Login
        offline={offline}
        title="Panel de comandas"
        subtitle="Recepción de pedidos en vivo para cocina y mostrador."
        onIn={(e) => {
          setNetDown(false);
          setEmail(e);
          setWelcomeToast(e);
        }}
      />
    );

  return (
    <div className="kds-shell">
      {welcomeToast && <GlassActionToast position="top" title="Monitor de comandas activo" subtitle={welcomeToast} />}
      <header className="kds-topbar liquid-glass-dark">
        <div className="kds-topbar-brand">
          <img src="/img/logo-on-brown.png" alt="Candy Cake" width={136} height={31} className="admin-logo" />
          <span className="kds-topbar-badge">Cocina & Mostrador</span>
        </div>

        <nav className="kds-topbar-nav" aria-label="Accesos rápidos">
          <Link href="/admin" className="kds-nav-link">
            <IconUsers size={15} />
            <span>Panel Admin</span>
          </Link>
          <Link href="/" className="kds-nav-link" target="_blank" rel="noopener">
            <span>Menú público</span>
            <IconExternal size={14} />
          </Link>
          <Link href="/admin" className="kds-nav-icon" aria-label="Ir al panel de administración" title="Panel Admin">
            <IconSettings size={17} />
          </Link>
        </nav>
      </header>

      {offline && (
        <p className="offline-notice" role="status">
          Sin conexión. Las acciones se activarán automáticamente al volver la red.
        </p>
      )}

      <main className="kds-main">
        <ComandaBoard guard={guard} offline={offline} />
      </main>
    </div>
  );
}
