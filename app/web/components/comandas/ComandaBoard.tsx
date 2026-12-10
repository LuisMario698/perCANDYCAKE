"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import {
  buildOrderCustomerMessage,
  formatCakeDate,
  type AdminOrderEntry,
  type OrderStatus,
} from "@/lib/orders-ui";
import { usePoll } from "@/lib/use-poll";
import { waLink } from "@/lib/whatsapp";
import type { Guard } from "../admin/AdminApp";
import {
  IconBanknote,
  IconBell,
  IconBellOff,
  IconCake,
  IconCalendar,
  IconCheck,
  IconClock,
  IconClose,
  IconExternal,
  IconMapPin,
  IconReceipt,
  IconSearch,
  IconStore,
  IconUsers,
  IconUtensils,
  IconWhatsApp,
} from "../Icons";
import { GlassActionToast } from "../LiquidGlassFeedback";
import { ComandaBoardSkeleton, Spinner } from "../Skeleton";
import { fold } from "@/lib/menu-types";

type StageFilter = "active" | "new" | "preparing" | "ready" | "closed";
type ModeFilter = "all" | "dine_in" | "pickup" | "delivery" | "cake";

const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "Nueva",
  preparing: "En cocina",
  ready: "Lista",
  completed: "Entregada",
  cancelled: "Cancelada",
};

/** Tono sutil de dos notas (Web Audio API) cuando entra una comanda nueva. */
function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.34);
    });
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {}
}

function ComandaCard({
  order,
  offline,
  busy,
  onAdvance,
}: {
  order: AdminOrderEntry;
  offline: boolean;
  busy: boolean;
  onAdvance: (order: AdminOrderEntry, next: OrderStatus) => void;
}) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const isActive = order.status === "new" || order.status === "preparing" || order.status === "ready";
  const urgency = isActive ? (order.elapsed_min >= 25 ? " is-urgent" : order.elapsed_min >= 15 ? " is-warn" : "") : "";
  const change = order.pay_with && order.pay_with > order.total ? order.pay_with - order.total : 0;

  const notifyCustomer = () => {
    if (!order.phone) return;
    window.open(waLink(order.phone, buildOrderCustomerMessage(order)), "_blank", "noopener");
  };

  const mapHref =
    order.maps_url?.trim() ||
    (order.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${order.address}, Puerto Peñasco`)}` : "");

  return (
    <article className={`kds-card is-${order.status}`}>
      <header className="kds-card-head">
        <div className="kds-folio-group">
          <span className="kds-code">{order.code}</span>
          <span className={`kds-mode-pill is-${order.mode}`}>
            {order.mode === "dine_in" ? (
              <IconUtensils size={13} />
            ) : order.mode === "pickup" ? (
              <IconStore size={13} />
            ) : (
              <IconMapPin size={13} />
            )}
            <span>
              {order.mode === "dine_in"
                ? `Comer aquí · ${order.dine_in_type === "with_reservation" ? "Con reserva" : "Sin reserva"}`
                : order.mode === "pickup"
                  ? `Para llevar${order.pickup_time ? ` · ${order.pickup_time}` : ""}`
                  : "A domicilio"}
            </span>
          </span>
        </div>
        <div className="kds-head-right">
          {isActive && (
            <span className={`kds-timer${urgency}`}>
              <IconClock size={12} />
              <span>{order.elapsed_min}m</span>
            </span>
          )}
          <span className={`status-chip is-ord-${order.status}`}>{STATUS_LABEL[order.status]}</span>
        </div>
      </header>

      {order.cake_date && (
        <div className="kds-cake-banner">
          <IconCake size={15} />
          <span>Pastel para: {formatCakeDate(order.cake_date)}</span>
        </div>
      )}

      <ul className="kds-items">
        {order.items.map((it, idx) => (
          <li key={idx} className="kds-item">
            <span className="kds-qty">{it.qty}×</span>
            <div className="kds-item-text">
              <span className="kds-item-name">
                {it.name_es}
                {it.variant_es && <span className="kds-item-var"> · {it.variant_es}</span>}
              </span>
              {it.note && <span className="kds-item-note">{it.categorySlug === "pasteles" ? `Mensaje: ${it.note}` : `Nota: ${it.note}`}</span>}
            </div>
            <span className="kds-item-sub">{money(it.qty * it.price)}</span>
          </li>
        ))}
      </ul>

      <div className="kds-meta-box">
        <div className="kds-customer-row">
          <div>
            <strong className="kds-customer-name">{order.name}</strong>
            <span className="kds-customer-phone">{order.phone.replace(/^52/, "")}</span>
          </div>
          {order.lang === "en" && <span className="lang-chip">EN</span>}
        </div>

        {order.mode === "dine_in" && (
          <div className="kds-dinein-box">
            <span className="meta-pill">
              <IconUsers size={13} />
              <span>{order.party_size ?? 1} {(order.party_size ?? 1) === 1 ? "comensal" : "comensales"}</span>
            </span>
            {order.dine_in_type === "with_reservation" ? (
              <span className="meta-pill is-res-pill">
                <IconCalendar size={13} />
                <span>Reserva: {order.reservation_ref || "Por confirmar"}</span>
              </span>
            ) : (
              <span className="meta-pill">
                <IconUtensils size={13} />
                <span>{order.table_note ? order.table_note : "Sin reservación · asignar en salón"}</span>
              </span>
            )}
          </div>
        )}

        {order.mode === "delivery" && order.address && (
          <div className="kds-delivery-box">
            <p className="kds-address">{order.address}</p>
            {order.references_text && <p className="kds-ref">Ref: {order.references_text}</p>}
            {mapHref && (
              <a href={mapHref} target="_blank" rel="noopener noreferrer" className="kds-map-link">
                <IconMapPin size={13} />
                <span>Abrir ubicación</span>
                <IconExternal size={12} />
              </a>
            )}
          </div>
        )}

        {order.notes && <p className="kds-order-note">“{order.notes}”</p>}

        <div className="kds-pay-row">
          <span className="kds-pay-detail">
            <IconBanknote size={14} />
            <span>
              Efectivo
              {order.pay_with ? ` · paga ${money(order.pay_with)}` : ""}
              {change > 0 ? ` · cambio ${money(change)}` : ""}
            </span>
          </span>
          <strong className="kds-total">{money(order.total)}</strong>
        </div>
      </div>

      {isActive && (
        <footer className="kds-actions">
          {confirmCancel ? (
            <div className="kds-confirm" role="alertdialog" aria-label={`Confirmar cancelación de ${order.code}`}>
              <span>¿Cancelar comanda?</span>
              <div className="row-gap">
                <button type="button" className="btn btn-danger btn-sm" disabled={offline || busy} onClick={() => onAdvance(order, "cancelled")}>
                  Sí, cancelar
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmCancel(false)}>
                  No
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="kds-primary-row">
                {order.status === "new" && (
                  <button type="button" className={`btn btn-primary kds-main-btn${busy ? " is-loading" : ""}`} disabled={offline || busy} onClick={() => onAdvance(order, "preparing")}>
                    {busy && <Spinner size={16} />}
                    <span>Pasar a cocina</span>
                  </button>
                )}
                {order.status === "preparing" && (
                  <button type="button" className={`btn btn-dark kds-main-btn${busy ? " is-loading" : ""}`} disabled={offline || busy} onClick={() => onAdvance(order, "ready")}>
                    {busy ? <Spinner size={16} /> : <IconCheck size={16} />}
                    <span>Marcar lista</span>
                  </button>
                )}
                {order.status === "ready" && (
                  <button type="button" className={`btn btn-success kds-main-btn${busy ? " is-loading" : ""}`} disabled={offline || busy} onClick={() => onAdvance(order, "completed")}>
                    {busy ? <Spinner size={16} /> : <IconCheck size={16} />}
                    <span>{order.mode === "dine_in" ? "Servido en mesa" : "Entregar pedido"}</span>
                  </button>
                )}

                {order.phone && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm kds-wa-btn"
                    onClick={notifyCustomer}
                    title="Avisar por WhatsApp"
                    aria-label={`Avisar por WhatsApp a ${order.name}`}
                  >
                    <IconWhatsApp size={16} />
                    <span>WhatsApp</span>
                  </button>
                )}
              </div>

              <button type="button" className="kds-cancel-link" disabled={offline || busy} onClick={() => setConfirmCancel(true)}>
                Cancelar pedido
              </button>
            </>
          )}
        </footer>
      )}
    </article>
  );
}

export function ComandaBoard({ guard, offline }: { guard: Guard; offline: boolean }) {
  const [orders, setOrders] = useState<AdminOrderEntry[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [stage, setStage] = useState<StageFilter>("active");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [search, setSearch] = useState("");
  const [soundOn, setSoundOn] = useState(false);
  const [notice, setNotice] = useState("");
  const [glassFeedback, setGlassFeedback] = useState<{ title: string; subtitle?: string } | null>(null);
  const knownNewIds = useRef<Set<number> | null>(null);

  useEffect(() => {
    if (!glassFeedback) return;
    const timer = setTimeout(() => setGlassFeedback(null), 2200);
    return () => clearTimeout(timer);
  }, [glassFeedback]);

  const load = useCallback(async () => {
    try {
      const r = await guard(api.get<{ orders: AdminOrderEntry[] }>("/api/admin/orders"));
      const freshNew = r.orders.filter((o) => o.status === "new").map((o) => o.id);
      if (knownNewIds.current !== null && soundOn) {
        const hasUnseen = freshNew.some((id) => !knownNewIds.current!.has(id));
        if (hasUnseen) playNewOrderChime();
      }
      knownNewIds.current = new Set(freshNew);
      setOrders(r.orders);
    } catch {}
  }, [guard, soundOn]);

  usePoll(load, 4000, !offline);
  useEffect(() => {
    if (!offline) load();
  }, [offline, load]);

  const advance = async (o: AdminOrderEntry, next: OrderStatus) => {
    setNotice("");
    setBusyId(o.id);
    try {
      await guard(api.patch(`/api/admin/orders/${o.id}`, { status: next }));
      setGlassFeedback({ title: `${o.code} · ${STATUS_LABEL[next]}`, subtitle: o.name });
      await load();
    } catch {
      setNotice(`No se pudo actualizar la comanda ${o.code}. Revisa la conexión.`);
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    const list = orders ?? [];
    const completedList = list.filter((o) => o.status === "completed");
    return {
      new: list.filter((o) => o.status === "new").length,
      preparing: list.filter((o) => o.status === "preparing").length,
      ready: list.filter((o) => o.status === "ready").length,
      closed: list.filter((o) => o.status === "completed" || o.status === "cancelled").length,
      active: list.filter((o) => o.status === "new" || o.status === "preparing" || o.status === "ready").length,
      revenue: completedList.reduce((s, o) => s + o.total, 0),
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = fold(search.trim());
    return (orders ?? []).filter((o) => {
      if (modeFilter === "dine_in" && o.mode !== "dine_in") return false;
      if (modeFilter === "pickup" && o.mode !== "pickup") return false;
      if (modeFilter === "delivery" && o.mode !== "delivery") return false;
      if (modeFilter === "cake" && !o.cake_date) return false;
      if (q) {
        const hay = fold(`${o.code} ${o.name} ${o.phone} ${o.reservation_ref ?? ""} ${o.table_note ?? ""} ${o.items.map((i) => `${i.name_es} ${i.variant_es ?? ""}`).join(" ")}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, modeFilter, search]);

  const visibleList = useMemo(() => {
    return filtered.filter((o) => {
      if (stage === "active") return o.status === "new" || o.status === "preparing" || o.status === "ready";
      if (stage === "closed") return o.status === "completed" || o.status === "cancelled";
      return o.status === stage;
    });
  }, [filtered, stage]);

  if (!orders) return <ComandaBoardSkeleton />;

  const byCol = (s: OrderStatus) => filtered.filter((o) => o.status === s);

  return (
    <section className="kds-section" aria-labelledby="kds-title">
      {glassFeedback && <GlassActionToast position="top" title={glassFeedback.title} subtitle={glassFeedback.subtitle} />}
      <div className="kds-toolbar">
        <div className="kds-title-wrap">
          <h1 id="kds-title" className="admin-title">
            Comandas <span className="admin-count">{counts.active}</span>
          </h1>
          <span className="kds-live-pill">
            <span className="live-dot" aria-hidden="true" />
            <span>Tiempo real</span>
          </span>
        </div>

        <div className="kds-toolbar-actions">
          <button
            type="button"
            className={`btn btn-sm ${soundOn ? "btn-dark" : "btn-ghost"}`}
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              if (next) playNewOrderChime();
            }}
            aria-pressed={soundOn}
          >
            {soundOn ? <IconBell size={16} /> : <IconBellOff size={16} />}
            <span>{soundOn ? "Alerta sonora activa" : "Activar sonido"}</span>
          </button>
        </div>
      </div>

      <div className="admin-kpis kds-kpis">
        <button type="button" className={`kpi-card kpi-btn${stage === "new" ? " is-selected" : ""}${counts.new > 0 ? " is-accent" : ""}`} onClick={() => setStage(stage === "new" ? "active" : "new")}>
          <span className="kpi-label">Nuevas</span>
          <strong className="kpi-val">{counts.new}</strong>
        </button>
        <button type="button" className={`kpi-card kpi-btn${stage === "preparing" ? " is-selected" : ""}`} onClick={() => setStage(stage === "preparing" ? "active" : "preparing")}>
          <span className="kpi-label">En cocina</span>
          <strong className="kpi-val">{counts.preparing}</strong>
        </button>
        <button type="button" className={`kpi-card kpi-btn${stage === "ready" ? " is-selected" : ""}`} onClick={() => setStage(stage === "ready" ? "active" : "ready")}>
          <span className="kpi-label">Listas</span>
          <strong className="kpi-val">{counts.ready}</strong>
        </button>
        <button type="button" className={`kpi-card kpi-btn${stage === "closed" ? " is-selected" : ""}`} onClick={() => setStage(stage === "closed" ? "active" : "closed")}>
          <span className="kpi-label">Entregadas hoy · {money(counts.revenue)}</span>
          <strong className="kpi-val">{counts.closed}</strong>
        </button>
      </div>

      <div className="kds-filters-bar sticky-bar">
        <label className="search kds-search">
          <span className="sr-only">Buscar comanda</span>
          <IconSearch size={16} className="search-icon" />
          <input
            type="search"
            className="input"
            placeholder="Buscar folio, cliente o platillo…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Limpiar búsqueda">
              <IconClose size={13} />
            </button>
          )}
        </label>
        <div className="filter-pills" role="group" aria-label="Etapa de comandas">
          {(
            [
              ["active", `Activas (${counts.active})`],
              ["new", `Nuevas (${counts.new})`],
              ["preparing", `En cocina (${counts.preparing})`],
              ["ready", `Listas (${counts.ready})`],
              ["closed", `Cerradas (${counts.closed})`],
            ] as [StageFilter, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" className={`filter-pill${stage === id ? " is-active" : ""}`} onClick={() => setStage(id)}>
              {label}
            </button>
          ))}
        </div>

        <div className="filter-pills" role="group" aria-label="Tipo de entrega">
          {(
            [
              ["all", "Todas"],
              ["dine_in", "Comer aquí"],
              ["pickup", "Para llevar"],
              ["delivery", "A domicilio"],
              ["cake", "Con pastel"],
            ] as [ModeFilter, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" className={`filter-pill is-subtle${modeFilter === id ? " is-active" : ""}`} onClick={() => setModeFilter(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p className="field-error admin-notice" role="alert">
          {notice}
        </p>
      )}

      {/* En escritorio con vista "active", tablero Kanban de 3 columnas */}
      {stage === "active" && counts.active > 0 ? (
        <>
          <div className="kds-kanban">
            {(
              [
                ["new", "Recibidas", byCol("new")],
                ["preparing", "En preparación", byCol("preparing")],
                ["ready", "Listas para entregar", byCol("ready")],
              ] as [OrderStatus, string, AdminOrderEntry[]][]
            ).map(([colKey, colTitle, list]) => (
              <div key={colKey} className={`kds-col is-col-${colKey}`}>
                <header className="kds-col-head">
                  <h2>{colTitle}</h2>
                  <span className="section-count">{list.length}</span>
                </header>
                <div className="kds-col-body">
                  {list.length === 0 ? (
                    <p className="kds-col-empty">Sin comandas en esta etapa</p>
                  ) : (
                    list.map((o) => <ComandaCard key={o.id} order={o} offline={offline} busy={busyId === o.id} onAdvance={advance} />)
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="kds-mobile-stack">
            {visibleList.map((o) => (
              <ComandaCard key={o.id} order={o} offline={offline} busy={busyId === o.id} onAdvance={advance} />
            ))}
          </div>
        </>
      ) : visibleList.length === 0 ? (
        <div className="admin-empty">
          <span className="admin-empty-ico" aria-hidden="true">
            <IconReceipt size={26} />
          </span>
          <p>{stage === "closed" ? "Aún no hay comandas cerradas hoy." : "No hay comandas pendientes en este momento."}</p>
          <p className="muted">Los pedidos enviados desde el menú digital aparecen aquí automáticamente cada pocos segundos.</p>
        </div>
      ) : (
        <div className="kds-grid">
          {visibleList.map((o) => (
            <ComandaCard key={o.id} order={o} offline={offline} busy={busyId === o.id} onAdvance={advance} />
          ))}
        </div>
      )}
    </section>
  );
}
