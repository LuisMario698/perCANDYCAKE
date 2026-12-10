"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import {
  isOrderClosed,
  loadHeaderBadge,
  ORDER_TOKEN_KEY,
  saveHeaderBadge,
  type PublicOrderState,
} from "@/lib/orders-ui";
import { isClosed as isQueueClosed, TOKEN_KEY as QUEUE_TOKEN_KEY, type QueueState } from "@/lib/queue-ui";
import { IconCalendar, IconReceipt, IconUsers, IconUtensils } from "./Icons";
import { LangToggle, useLang } from "./LangProvider";

export type ClientSection = "menu" | "queue" | "reserve" | "order" | "other";

export function PageHeader({
  current,
  activeOrderOverride,
}: {
  current?: ClientSection;
  activeOrderOverride?: { token: string; code: string } | null;
}) {
  const { t } = useLang();
  const [section, setSection] = useState<ClientSection>(current ?? "other");
  const [activeOrder, setActiveOrder] = useState<{ token: string; code: string } | null>(null);
  const [activeQueue, setActiveQueue] = useState<{ token: string; code: string } | null>(null);

  useEffect(() => {
    if (current) {
      setSection(current);
    } else if (typeof window !== "undefined") {
      const p = window.location.pathname;
      if (p === "/") setSection("menu");
      else if (p.startsWith("/fila")) setSection("queue");
      else if (p.startsWith("/reservar")) setSection("reserve");
      else if (p.startsWith("/pedido")) setSection("order");
    }
  }, [current]);

  useEffect(() => {
    try {
      const oTok = localStorage.getItem(ORDER_TOKEN_KEY);
      if (oTok && current !== "order") {
        const cached = loadHeaderBadge("order", oTok);
        if (cached !== undefined) {
          setActiveOrder(cached);
        } else {
          api
            .get<PublicOrderState>(`/api/orders/status?t=${encodeURIComponent(oTok)}`)
            .then((s) => {
              if (!isOrderClosed(s.status)) {
                const badge = { token: oTok, code: s.code };
                setActiveOrder(badge);
                saveHeaderBadge("order", oTok, badge);
              } else {
                localStorage.removeItem(ORDER_TOKEN_KEY);
                saveHeaderBadge("order", oTok, null);
              }
            })
            .catch((e) => {
              if (e instanceof ApiError && e.status === 404) {
                localStorage.removeItem(ORDER_TOKEN_KEY);
                saveHeaderBadge("order", oTok, null);
              }
            });
        }
      }
      const qTok = localStorage.getItem(QUEUE_TOKEN_KEY);
      if (qTok && current !== "queue") {
        const cached = loadHeaderBadge("queue", qTok);
        if (cached !== undefined) {
          setActiveQueue(cached);
        } else {
          api
            .get<QueueState>(`/api/queue/status?t=${encodeURIComponent(qTok)}`)
            .then((s) => {
              if (!isQueueClosed(s.status)) {
                const badge = { token: qTok, code: s.code };
                setActiveQueue(badge);
                saveHeaderBadge("queue", qTok, badge);
              } else {
                localStorage.removeItem(QUEUE_TOKEN_KEY);
                saveHeaderBadge("queue", qTok, null);
              }
            })
            .catch((e) => {
              if (e instanceof ApiError && e.status === 404) {
                localStorage.removeItem(QUEUE_TOKEN_KEY);
                saveHeaderBadge("queue", qTok, null);
              }
            });
        }
      }
    } catch {}
  }, [current]);

  const shownOrder = activeOrderOverride !== undefined ? activeOrderOverride : activeOrder;

  return (
    <header className={`client-navbar liquid-glass-bar${section === "menu" ? " is-menu-top" : ""}`}>
      <div className="client-navbar-in">
        <Link href="/" className="brand-link">
          <img src="/img/logo.png" alt="Candy Cake" width={800} height={143} className="logo logo-nav" />
          {section !== "menu" && <span className="sr-only">{t("page.back")}</span>}
        </Link>

        <nav className="client-nav-pills" aria-label="Candy Cake">
          <Link href="/" className="cnav-pill" aria-current={section === "menu" ? "page" : undefined}>
            <IconUtensils size={15} />
            <span>{t("nav.menu")}</span>
          </Link>
          <Link href="/fila" className="cnav-pill" aria-current={section === "queue" ? "page" : undefined}>
            <IconUsers size={15} />
            <span>{t("nav.queue")}</span>
          </Link>
          <Link href="/reservar" className="cnav-pill" aria-current={section === "reserve" ? "page" : undefined}>
            <IconCalendar size={15} />
            <span>{t("nav.reserve")}</span>
          </Link>
        </nav>

        <div className="client-nav-right">
          {activeQueue && section !== "queue" && (
            <Link href={`/fila/estado?t=${encodeURIComponent(activeQueue.token)}`} className="live-order-pill">
              <span className="live-dot" aria-hidden="true" />
              <span>
                {t("menu.activeQueue")} · {activeQueue.code}
              </span>
            </Link>
          )}
          {shownOrder && section !== "order" && (
            <Link href={`/pedido?t=${encodeURIComponent(shownOrder.token)}`} className="live-order-pill">
              <span className="live-dot" aria-hidden="true" />
              <IconReceipt size={13} />
              <span>
                {t("menu.activeOrder")} · {shownOrder.code}
              </span>
            </Link>
          )}
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
