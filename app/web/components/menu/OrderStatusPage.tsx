"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, notifyLiveSync, type Config } from "@/lib/api";
import { money } from "@/lib/format";
import { pick, type Key } from "@/lib/i18n";
import {
  clearOrderSnapshot,
  formatCakeDate,
  isOrderClosed,
  loadOrderSnapshot,
  ORDER_TOKEN_KEY,
  orderStepIndex,
  saveHeaderBadge,
  saveOrderSnapshot,
  type PublicOrderState,
} from "@/lib/orders-ui";
import { usePoll } from "@/lib/use-poll";
import { waLink } from "@/lib/whatsapp";
import { IconCake, IconCheck, IconMapPin, IconStore, IconUtensils, IconWhatsApp } from "../Icons";
import { useLang } from "../LangProvider";
import { OfflineNotice, useOnline } from "../OfflineNotice";
import { PageHeader } from "../PageHeader";
import { OrderStatusSkeleton, Spinner } from "../Skeleton";

export function OrderStatusPage() {
  const { lang, t } = useLang();
  const params = useSearchParams();
  const urlTok = params.get("t") ?? "";
  const [token, setToken] = useState<string>(urlTok);
  const [state, setState] = useState<PublicOrderState | null>(() => (urlTok ? loadOrderSnapshot(urlTok) : null));
  const [config, setConfig] = useState<Config | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [netDown, setNetDown] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelLocked, setCancelLocked] = useState(false);
  const [time, setTime] = useState("");
  const online = useOnline();
  const offline = !online || netDown;

  useEffect(() => {
    const q = urlTok || localStorage.getItem(ORDER_TOKEN_KEY) || "";
    setToken(q);
    if (!q) {
      setNotFound(true);
    } else {
      const snap = loadOrderSnapshot(q);
      if (snap) setState((prev) => prev ?? snap);
    }
    api.get<Config>("/api/config").then(setConfig).catch(() => {});
  }, [urlTok]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const s = await api.get<PublicOrderState>(`/api/orders/status?t=${encodeURIComponent(token)}`);
      setState(s);
      saveOrderSnapshot(token, s);
      setNetDown(false);
      setNotFound(false);
      setTime(new Date().toLocaleTimeString(lang === "en" ? "en-US" : "es-MX", { hour: "numeric", minute: "2-digit" }));
      if (isOrderClosed(s.status)) {
        localStorage.removeItem(ORDER_TOKEN_KEY);
        clearOrderSnapshot(token);
        saveHeaderBadge("order", token, null);
      } else {
        saveHeaderBadge("order", token, { token, code: s.code });
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setNotFound(true);
        localStorage.removeItem(ORDER_TOKEN_KEY);
        clearOrderSnapshot(token);
        saveHeaderBadge("order", token, null);
      } else if (e instanceof ApiError && e.offline) {
        setNetDown(true);
      }
    }
  }, [token, lang]);

  usePoll(load, 2800, Boolean(token) && !notFound && (!state || !isOrderClosed(state.status)));

  const cancelOrder = async () => {
    setConfirmCancel(false);
    setCancelling(true);
    try {
      await api.post("/api/orders/cancel", { t: token });
      notifyLiveSync();
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setCancelLocked(true);
      await load();
    } finally {
      setCancelling(false);
    }
  };

  const statusText = (s: PublicOrderState): string => {
    if (s.status === "ready") {
      if (s.mode === "dine_in") return t("ord.s.ready.dine_in");
      return t(s.mode === "delivery" ? "ord.s.ready.delivery" : "ord.s.ready.pickup");
    }
    return t(`ord.s.${s.status}` as Key);
  };

  const step = state ? orderStepIndex(state.status) : -1;
  const waHref = state
    ? waLink(
        config?.whatsapp_number ?? "526381165691",
        lang === "en" ? `Hi Candy Cake, checking on my order ${state.code}.` : `Hola Candy Cake, escribo por mi pedido ${state.code}.`,
      )
    : "";

  return (
    <>
      <PageHeader current="order" />
      <OfflineNotice show={offline} />
      <main className="split-page status-split">
        {notFound ? (
          <div className="split-card glass-surface-card">
            <p className="lead">{t("ord.notFound")}</p>
            <Link className="btn btn-primary" href="/">
              {t("ord.backMenu")}
            </Link>
          </div>
        ) : !state ? (
          <OrderStatusSkeleton />
        ) : (
          <>
            <div className={`ticket order-ticket is-ord-${state.status}`}>
              <p className="ticket-label">{t("ord.folio")}</p>
              <p className="ticket-code">{state.code}</p>

              <span className="order-mode-tag">
                {state.mode === "dine_in" ? (
                  <IconUtensils size={14} />
                ) : state.mode === "pickup" ? (
                  <IconStore size={14} />
                ) : (
                  <IconMapPin size={14} />
                )}
                <span>
                  {state.mode === "dine_in"
                    ? `${t("bag.dineIn")} · ${
                        state.dine_in_type === "with_reservation"
                          ? `${t("bag.withRes")}${state.reservation_ref ? ` (${state.reservation_ref})` : ""}`
                          : `${t("bag.withoutRes")}${state.table_note ? ` · ${state.table_note}` : ""}`
                      }${state.party_size ? ` · ${state.party_size} pers.` : ""}`
                    : state.mode === "pickup"
                      ? `${t("bag.pickup")}${state.pickup_time ? ` · ${state.pickup_time}` : ""}`
                      : t("bag.delivery")}
                </span>
              </span>

              {state.status !== "cancelled" && (
                <ol className="order-stepper" aria-label={t("ord.title")}>
                  {[t("ord.step1"), t("ord.step2"), t("ord.step3")].map((lbl, idx) => {
                    const done = step >= idx;
                    const current = step === idx && state.status !== "completed";
                    return (
                      <li key={idx} className={`order-step${done ? " is-done" : ""}${current ? " is-current" : ""}`}>
                        <span className="order-step-dot">{done ? <IconCheck size={13} strokeWidth={2.6} /> : idx + 1}</span>
                        <span className="order-step-label">{lbl}</span>
                      </li>
                    );
                  })}
                </ol>
              )}

              <p className="ticket-status" role="status" aria-live="polite">
                {statusText(state)}
              </p>

              {time && (
                <p className="hint">
                  {t("q.updated")} {time}
                </p>
              )}
            </div>

            <div className="status-side-stack">
              <section className="order-detail-card glass-surface-card" aria-labelledby="ord-sum-h">
                <h2 id="ord-sum-h" className="order-detail-title">
                  {t("ord.summary")}
                </h2>

                {state.cake_date && (
                  <p className="kds-cake-banner">
                    <IconCake size={15} />
                    <span>
                      {t("bag.cakeDate")}: {formatCakeDate(state.cake_date)}
                    </span>
                  </p>
                )}

                <ul className="order-detail-items">
                  {state.items.map((it, idx) => (
                    <li key={idx}>
                      <span className="order-detail-qty">{it.qty}×</span>
                      <div className="order-detail-name">
                        <span>{pick(it, "name", lang)}</span>
                        {it.variant_es && <small>{lang === "en" ? it.variant_en || it.variant_es : it.variant_es}</small>}
                        {it.note && <small className="bag-line-note">“{it.note}”</small>}
                      </div>
                      <span className="order-detail-price">{money(it.qty * it.price)}</span>
                    </li>
                  ))}
                </ul>

                <div className="order-detail-total">
                  <span>{t("bag.total")}</span>
                  <strong>{money(state.total)}</strong>
                </div>
              </section>

              {cancelLocked && (
                <p className="callout" role="status">
                  {t("ord.cancelLocked")}
                </p>
              )}

              <div className="status-actions">
                <Link className="btn btn-dark btn-block" href="/">
                  {t("ord.backMenu")}
                </Link>

                <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-block">
                  <IconWhatsApp size={18} />
                  <span>WhatsApp Candy Cake</span>
                </a>

                {state.status === "new" &&
                  (confirmCancel ? (
                    <div className="confirm" role="alertdialog" aria-label={t("ord.cancel")}>
                      <p>{t("q.cancelAsk")}</p>
                      <div className="row-gap">
                        <button type="button" className="btn btn-danger btn-sm" onClick={cancelOrder}>
                          {t("q.cancelYes")}
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmCancel(false)}>
                          {t("q.cancelNo")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className={`btn btn-ghost btn-block${cancelling ? " is-loading" : ""}`} disabled={cancelling} onClick={() => setConfirmCancel(true)}>
                      {cancelling && <Spinner size={16} />}
                      <span>{t("ord.cancel")}</span>
                    </button>
                  ))}
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
