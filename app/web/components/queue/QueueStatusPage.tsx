"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import { isClosed, layersFor, TOKEN_KEY, type QueueState } from "@/lib/queue-ui";
import { usePoll } from "@/lib/use-poll";
import { CakeProgress } from "../CakeProgress";
import { useLang } from "../LangProvider";
import { OfflineNotice } from "../OfflineNotice";
import { PageHeader } from "../PageHeader";

export function QueueStatusPage() {
  const { lang, t } = useLang();
  const token = useSearchParams().get("t") ?? "";
  const [state, setState] = useState<QueueState | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [offline, setOffline] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [confirming, setConfirming] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) return setNotFound(true);
    try {
      const s = await api.get<QueueState>(`/api/queue/status?t=${encodeURIComponent(token)}`);
      setState(s);
      setOffline(false);
      setUpdatedAt(new Date());
      localStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setNotFound(true);
        if (localStorage.getItem(TOKEN_KEY) === token) localStorage.removeItem(TOKEN_KEY);
      } else setOffline(true);
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);
  // Sigue consultando mientras no haya respuesta (sin red al abrir) o el lugar siga activo; para en estados cerrados.
  usePoll(refresh, 10_000, !notFound && (!state || !isClosed(state.status)));

  const cancel = async () => {
    try {
      await api.post("/api/queue/cancel", { t: token });
      setConfirming(false);
      refresh();
    } catch {
      setOffline(true);
    }
  };

  const time = updatedAt?.toLocaleTimeString(lang === "en" ? "en-US" : "es-MX", { hour: "numeric", minute: "2-digit" });

  return (
    <>
      <PageHeader />
      <OfflineNotice show={offline} />
      <main className="page narrow status-page">
        {notFound ? (
          <div className="form-page">
            <p className="lead">{t("q.notFound")}</p>
            <Link className="btn btn-primary" href="/fila">
              {t("q.joinAgain")}
            </Link>
          </div>
        ) : !state ? (
          <p className="muted loading">{t("common.loading")}</p>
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

            <div className="status-actions">
              {isClosed(state.status) ? (
                <Link className="btn btn-primary btn-block" href="/fila">
                  {t("q.joinAgain")}
                </Link>
              ) : (
                <Link className="btn btn-dark btn-block" href="/">
                  {t("q.menuWhileWait")}
                </Link>
              )}
              {!isClosed(state.status) &&
                (confirming ? (
                  <div className="confirm" role="alertdialog" aria-label={t("q.cancelAsk")}>
                    <p>{t("q.cancelAsk")}</p>
                    <div className="row-gap">
                      <button type="button" className="btn btn-primary btn-sm" onClick={cancel}>
                        {t("q.cancelYes")}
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
          </>
        )}
      </main>
    </>
  );
}
