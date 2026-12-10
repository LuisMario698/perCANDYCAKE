"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import { isClosed, layersFor, TOKEN_KEY, type QueueState } from "@/lib/queue-ui";
import { saveHeaderBadge } from "@/lib/orders-ui";
import { usePoll } from "@/lib/use-poll";
import { CakeProgress } from "../CakeProgress";
import { IconClock, IconUtensils } from "../Icons";
import { useLang } from "../LangProvider";
import { OfflineNotice } from "../OfflineNotice";
import { PageHeader } from "../PageHeader";
import { QueueStatusSkeleton, Spinner } from "../Skeleton";

export function QueueStatusPage() {
  const { lang, t } = useLang();
  const token = useSearchParams().get("t") ?? "";
  const [state, setState] = useState<QueueState | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [offline, setOffline] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) return setNotFound(true);
    try {
      const s = await api.get<QueueState>(`/api/queue/status?t=${encodeURIComponent(token)}`);
      setState(s);
      setOffline(false);
      setUpdatedAt(new Date());
      localStorage.setItem(TOKEN_KEY, token);
      saveHeaderBadge("queue", token, isClosed(s.status) ? null : { token, code: s.code });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setNotFound(true);
        if (localStorage.getItem(TOKEN_KEY) === token) localStorage.removeItem(TOKEN_KEY);
        saveHeaderBadge("queue", token, null);
      } else setOffline(true);
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);
  usePoll(refresh, 10_000, !notFound && (!state || !isClosed(state.status)));

  const cancel = async () => {
    setCancelling(true);
    try {
      await api.post("/api/queue/cancel", { t: token });
      setConfirming(false);
      refresh();
    } catch {
      setOffline(true);
    } finally {
      setCancelling(false);
    }
  };

  const time = updatedAt?.toLocaleTimeString(lang === "en" ? "en-US" : "es-MX", { hour: "numeric", minute: "2-digit" });

  return (
    <>
      <PageHeader current="queue" />
      <OfflineNotice show={offline} />
      <main className="split-page status-split">
        {notFound ? (
          <div className="split-card glass-surface-card">
            <p className="lead">{t("q.notFound")}</p>
            <Link className="btn btn-primary" href="/fila">
              {t("q.joinAgain")}
            </Link>
          </div>
        ) : !state ? (
          <QueueStatusSkeleton />
        ) : (
          <>
            <div className={`ticket is-${state.status}`}>
              <p className="ticket-label">{t("q.yourCode")}</p>
              <p className="ticket-code">{state.code}</p>
              <CakeProgress layers={layersFor(state)} label={t(`q.s.${state.status}` as Key)} />
              <p className="ticket-status" role="status" aria-live="polite">
                {t(`q.s.${state.status}` as Key)}
              </p>
              {state.status === "waiting" && (
                <dl className="ticket-stats">
                  <div>
                    <dt>{t("q.position")}</dt>
                    <dd>{state.position}</dd>
                  </div>
                  <div>
                    <dt>{t("q.ahead")}</dt>
                    <dd>{state.ahead}</dd>
                  </div>
                  <div>
                    <dt>{t("q.wait")}</dt>
                    <dd>
                      {state.wait_min} <small>{t("q.min")}</small>
                    </dd>
                  </div>
                </dl>
              )}
              {time && (
                <p className="hint">
                  {t("q.updated")} {time}
                </p>
              )}
            </div>

            <aside className="status-side-card glass-surface-card">
              <div className="status-side-info">
                <span className="info-badge">
                  <IconClock size={14} />
                  <span>{t("q.hoursBadge")}</span>
                </span>
                <h2 className="h-section">{t("q.title")}</h2>
                <p className="muted">{t("q.lead")}</p>
              </div>

              <div className="status-actions">
                {isClosed(state.status) ? (
                  <Link className="btn btn-primary btn-block btn-lg" href="/fila">
                    {t("q.joinAgain")}
                  </Link>
                ) : (
                  <Link className="btn btn-dark btn-block btn-lg" href="/">
                    <IconUtensils size={17} />
                    <span>{t("q.menuWhileWait")}</span>
                  </Link>
                )}
                {!isClosed(state.status) &&
                  (confirming ? (
                    <div className="confirm" role="alertdialog" aria-label={t("q.cancelAsk")}>
                      <p>{t("q.cancelAsk")}</p>
                      <div className="row-gap">
                        <button type="button" className={`btn btn-danger btn-sm${cancelling ? " is-loading" : ""}`} disabled={cancelling} onClick={cancel}>
                          {cancelling && <Spinner size={14} />}
                          <span>{t("q.cancelYes")}</span>
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)} autoFocus>
                          {t("q.cancelNo")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirming(true)}>
                      {t("q.cancel")}
                    </button>
                  ))}
              </div>
            </aside>
          </>
        )}
      </main>
    </>
  );
}
