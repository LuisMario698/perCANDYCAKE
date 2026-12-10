"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  buildReservationCustomerMessage,
  type AdminReservationEntry,
  type ReservationStatus,
} from "@/lib/orders-ui";
import { OCCASION_TEXT } from "@/lib/reservation";
import { usePoll } from "@/lib/use-poll";
import { waLink } from "@/lib/whatsapp";
import { IconCalendar, IconCheck, IconClock, IconUsers, IconWhatsApp } from "../Icons";
import { GlassActionToast } from "../LiquidGlassFeedback";
import { ReservationsTabSkeleton, Spinner } from "../Skeleton";
import type { Guard } from "./AdminApp";

const STATUS_TEXT: Record<ReservationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  seated: "En mesa",
  cancelled: "Cancelada",
};

export function ReservationsTab({ guard, offline }: { guard: Guard; offline: boolean }) {
  const [list, setList] = useState<AdminReservationEntry[] | null>(null);
  const [filter, setFilter] = useState<"active" | "closed">("active");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [glassFeedback, setGlassFeedback] = useState<{ title: string; subtitle?: string } | null>(null);

  useEffect(() => {
    if (!glassFeedback) return;
    const timer = setTimeout(() => setGlassFeedback(null), 2200);
    return () => clearTimeout(timer);
  }, [glassFeedback]);

  const load = useCallback(async () => {
    try {
      const r = await guard(api.get<{ reservations: AdminReservationEntry[] }>("/api/admin/reservations"));
      setList(r.reservations);
    } catch {}
  }, [guard]);

  usePoll(load, 6000, !offline);
  useEffect(() => {
    if (!offline) load();
  }, [offline, load]);

  const act = async (res: AdminReservationEntry, to: ReservationStatus, notify = false) => {
    setNotice("");
    if (notify && res.phone) {
      window.open(waLink(res.phone, buildReservationCustomerMessage(res)), "_blank", "noopener");
    }
    setBusyId(res.id);
    try {
      await guard(api.patch(`/api/admin/reservations/${res.id}`, { status: to }));
      setGlassFeedback({ title: `${res.code} · ${STATUS_TEXT[to]}`, subtitle: res.name });
      await load();
    } catch {
      setNotice(`No se pudo actualizar ${res.code}. Revisa la conexión.`);
    } finally {
      setBusyId(null);
    }
  };

  const active = useMemo(() => (list ?? []).filter((r) => r.status === "pending" || r.status === "confirmed"), [list]);
  const closed = useMemo(() => (list ?? []).filter((r) => r.status === "seated" || r.status === "cancelled"), [list]);
  const shown = filter === "active" ? active : closed;

  if (!list) return <ReservationsTabSkeleton />;

  return (
    <section className="admin-section" aria-labelledby="res-admin-title">
      {glassFeedback && <GlassActionToast position="top" title={glassFeedback.title} subtitle={glassFeedback.subtitle} />}
      <div className="admin-head-row sticky-bar">
        <h1 id="res-admin-title" className="admin-title">
          Reservaciones <span className="admin-count">{active.length}</span>
        </h1>
        <div className="filter-pills" role="group" aria-label="Vista de reservaciones">
          <button type="button" className={`filter-pill${filter === "active" ? " is-active" : ""}`} onClick={() => setFilter("active")}>
            Próximas ({active.length})
          </button>
          <button type="button" className={`filter-pill${filter === "closed" ? " is-active" : ""}`} onClick={() => setFilter("closed")}>
            Cerradas ({closed.length})
          </button>
        </div>
      </div>

      {notice && (
        <p className="field-error admin-notice" role="alert">
          {notice}
        </p>
      )}

      {shown.length === 0 ? (
        <div className="admin-empty">
          <span className="admin-empty-ico" aria-hidden="true">
            <IconCalendar size={26} />
          </span>
          <p>{filter === "active" ? "Sin reservaciones próximas." : "Sin reservaciones cerradas."}</p>
          <p className="muted">Las solicitudes enviadas desde /reservar aparecen aquí automáticamente.</p>
        </div>
      ) : (
        <div className="queue-cards">
          {shown.map((r) => {
            const isOpen = r.status === "pending" || r.status === "confirmed";
            const occ = r.occasion && r.occasion !== "none" ? OCCASION_TEXT[r.occasion]?.es ?? r.occasion : "";
            return (
              <article key={r.id} className={`queue-card is-res-card is-${r.status}`}>
                <div className="queue-card-head">
                  <span className="queue-code">{r.code}</span>
                  <span className={`status-chip is-res-${r.status}`}>{STATUS_TEXT[r.status]}</span>
                </div>

                <p className="queue-name">{r.name}</p>

                <div className="queue-meta">
                  <span className="meta-pill">
                    <IconCalendar size={13} />
                    <span>{r.res_date}</span>
                  </span>
                  <span className="meta-pill">
                    <IconClock size={13} />
                    <span>{r.res_time}</span>
                  </span>
                  <span className="meta-pill">
                    <IconUsers size={13} />
                    <span>{r.party} pers.</span>
                  </span>
                  {occ && <span className="lang-chip">{occ}</span>}
                  {r.lang === "en" && <span className="lang-chip">EN</span>}
                </div>

                {r.notes && <p className="kds-order-note">“{r.notes}”</p>}

                {isOpen && (
                  <div className="res-actions">
                    {r.status === "pending" && (
                      <button
                        type="button"
                        className={`btn btn-primary btn-sm${busyId === r.id ? " is-loading" : ""}`}
                        disabled={offline || busyId === r.id}
                        onClick={() => act(r, "confirmed", false)}
                      >
                        {busyId === r.id ? <Spinner size={14} /> : <IconCheck size={15} />}
                        <span>Confirmar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-dark btn-sm"
                      disabled={offline || busyId === r.id}
                      onClick={() => act(r, "seated", false)}
                    >
                      <span>En mesa</span>
                    </button>
                    {r.phone && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => window.open(waLink(r.phone, buildReservationCustomerMessage(r)), "_blank", "noopener")}
                      >
                        <IconWhatsApp size={15} />
                        <span>WhatsApp</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={offline || busyId === r.id}
                      onClick={() => act(r, "cancelled", false)}
                    >
                      <span>Cancelar</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
