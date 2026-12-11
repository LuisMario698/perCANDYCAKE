"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, notifyLiveSync, type Config } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import {
  clearReservationSnapshot,
  loadReservationSnapshot,
  RES_TOKEN_KEY,
  saveReservationSnapshot,
  type PublicReservationSnap,
  type ReservationStatus,
} from "@/lib/orders-ui";
import {
  emptyReservation,
  OCCASION_TEXT,
  OCCASIONS,
  PARTY_OPTIONS,
  timeSlots,
  toReservation,
  validateReservation,
  type ReservationForm,
} from "@/lib/reservation";
import { usePoll } from "@/lib/use-poll";
import { buildReservationMessage, waLink } from "@/lib/whatsapp";
import { localNow } from "@shared/time";
import { describe, Field } from "./Field";
import { IconBanknote, IconCalendar, IconClock, IconWhatsApp } from "./Icons";
import { useLang } from "./LangProvider";
import { GlassConfirmOrb } from "./LiquidGlassFeedback";
import { PageHeader } from "./PageHeader";
import { ReservationTicketSkeleton, Spinner } from "./Skeleton";

const ERR: Record<string, Key> = { name: "err.name", phone: "err.phone", date: "err.date", time: "err.time", party: "err.party" };

function timeLabel(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
}

export function ReservationPage() {
  const { lang, t } = useLang();
  const [form, setForm] = useState<ReservationForm>(emptyReservation);
  const [errors, setErrors] = useState<string[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [resToken, setResToken] = useState<string>("");
  const [created, setCreated] = useState<PublicReservationSnap | null>(null);
  const [checkingSaved, setCheckingSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [netErr, setNetErr] = useState(false);
  const [today] = useState(() => localNow().day);
  const sending = useRef(false);

  useEffect(() => {
    api.get<Config>("/api/config").then(setConfig).catch(() => {});
    try {
      const c = JSON.parse(localStorage.getItem("cc_customer") ?? "{}");
      setForm((f) => ({ ...f, name: c.name ?? "", phone: c.phone ?? "" }));
      const savedTok = localStorage.getItem(RES_TOKEN_KEY) ?? "";
      if (savedTok) {
        setResToken(savedTok);
        const snap = loadReservationSnapshot(savedTok);
        if (snap) setCreated(snap);
        else setCheckingSaved(true);
      }
    } catch {}
  }, []);

  const pollReservation = useCallback(async () => {
    if (!resToken) return;
    try {
      const s = await api.get<{ code: string; name: string; res_date: string; res_time: string; party: string; status: ReservationStatus }>(
        `/api/reservations/status?t=${encodeURIComponent(resToken)}`,
      );
      if (s.status === "cancelled" || s.status === "seated") {
        localStorage.removeItem(RES_TOKEN_KEY);
        clearReservationSnapshot(resToken);
      }
      setCreated((prev) => {
        const next: PublicReservationSnap = {
          code: s.code,
          status: s.status,
          res_date: s.res_date,
          res_time: s.res_time,
          party: s.party,
          waHref:
            prev?.waHref ||
            waLink(
              config?.whatsapp_number ?? "526381165691",
              lang === "en"
                ? `Hi Candy Cake, checking on my booking ${s.code} for ${s.res_date} at ${s.res_time}.`
                : `Hola Candy Cake, consulto mi reservación ${s.code} para el ${s.res_date} a las ${s.res_time}.`,
            ),
        };
        if (s.status !== "cancelled" && s.status !== "seated") saveReservationSnapshot(resToken, next);
        return next;
      });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        localStorage.removeItem(RES_TOKEN_KEY);
        clearReservationSnapshot(resToken);
        setResToken("");
        setCreated(null);
      }
    } finally {
      setCheckingSaved(false);
    }
  }, [resToken, config?.whatsapp_number, lang]);

  usePoll(pollReservation, 3500, Boolean(resToken));

  const set = (k: keyof ReservationForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => x.filter((f) => f !== k));
  };
  const err = (k: string) => (errors.includes(k) ? t(ERR[k]) : undefined);

  const validate = () => {
    const found = validateReservation(form, localNow().day);
    setErrors(found);
    if (found.length) {
      document.getElementById(`res-${found[0]}`)?.focus();
      return false;
    }
    localStorage.setItem("cc_customer", JSON.stringify({ name: form.name.trim(), phone: form.phone.trim() }));
    return true;
  };

  const makeWaHref = () =>
    waLink(config?.whatsapp_number ?? "526381165691", buildReservationMessage(toReservation(form, lang)));

  const submitDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setNetErr(false);
    if (!validate() || sending.current) return;
    sending.current = true;
    setBusy(true);
    const waHref = makeWaHref();
    try {
      const r = await api.post<{ code: string; token: string; status: ReservationStatus }>("/api/reservations", {
        ...form,
        name: form.name.trim(),
        phone: form.phone.trim(),
        lang,
      });
      const snap: PublicReservationSnap = {
        code: r.code,
        status: r.status,
        waHref,
        res_date: form.date,
        res_time: form.time,
        party: form.party,
      };
      localStorage.setItem(RES_TOKEN_KEY, r.token);
      saveReservationSnapshot(r.token, snap);
      notifyLiveSync();
      setResToken(r.token);
      setCreated(snap);
    } catch {
      setNetErr(true);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const sendViaWhatsAppOnly = () => {
    if (!validate()) return;
    window.open(makeWaHref(), "_blank", "noopener");
  };

  return (
    <>
      <PageHeader current="reserve" />
      <main className="split-page">
        <section className="split-info">
          <span className="info-badge">
            <IconCalendar size={14} />
            <span>1:00 p.m. – 9:00 p.m.</span>
          </span>
          <h1 className="h-display">{t("res.title")}</h1>
          <p className="lead">{t("res.lead")}</p>

          <aside className="callout" aria-labelledby="morning-rule">
            <h2 id="morning-rule" className="callout-title">
              {t("res.morningTitle")}
            </h2>
            <p>{t("res.morningBody")}</p>
            <Link href="/fila" className="btn btn-dark btn-sm">
              {t("res.morningCta")}
            </Link>
          </aside>

          <div className="info-mini-grid">
            <div className="info-mini-card">
              <IconClock size={17} />
              <strong>{t("res.infoHoursTitle")}</strong>
              <p>{t("res.infoHoursBody")}</p>
            </div>
            <div className="info-mini-card">
              <IconBanknote size={17} />
              <strong>{t("res.infoPayTitle")}</strong>
              <p>{t("res.infoPayBody")}</p>
            </div>
          </div>
        </section>

        <section className="split-card glass-surface-card">
          {checkingSaved && !created ? (
            <ReservationTicketSkeleton />
          ) : created ? (
            <div className="done is-flush glass-celebrate-card">
              <GlassConfirmOrb size={58} />
              <p className="eyebrow">{created.code}</p>
              <h2 className="h-section">{t("res.sentTitle")}</h2>
              <span className={`status-chip is-res-${created.status}`}>{t(`res.s.${created.status}` as Key)}</span>
              {created.res_date && created.res_time && (
                <p className="order-mode-tag">
                  <IconCalendar size={14} />
                  <span>
                    {created.res_date} · {timeLabel(created.res_time)}
                    {created.party ? ` · ${created.party} pers.` : ""}
                  </span>
                </p>
              )}
              <p className="muted">{t("res.sentBody")}</p>
              <div className="sent-actions">
                <a href={created.waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-block">
                  <IconWhatsApp size={18} />
                  <span>{t("res.send")}</span>
                </a>
                <button
                  type="button"
                  className="btn btn-ghost btn-block"
                  onClick={() => {
                    localStorage.removeItem(RES_TOKEN_KEY);
                    clearReservationSnapshot(resToken);
                    setResToken("");
                    setCreated(null);
                  }}
                >
                  {t("res.again")}
                </button>
              </div>
            </div>
          ) : (
            <form className="form-grid" noValidate onSubmit={submitDirect}>
              <div className="two-col">
                <Field id="res-date" label={t("res.date")} error={err("date")}>
                  <input id="res-date" className="input" type="date" min={today} value={form.date} onChange={set("date")} {...describe("res-date", err("date"))} />
                </Field>
                <Field id="res-time" label={t("res.time")} error={err("time")}>
                  <select id="res-time" className="select" value={form.time} onChange={set("time")} {...describe("res-time", err("time"))}>
                    <option value="">{t("res.timePh")}</option>
                    {timeSlots().map((hm) => (
                      <option key={hm} value={hm}>
                        {timeLabel(hm)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="two-col">
                <Field id="res-party" label={t("res.party")} error={err("party")}>
                  <select id="res-party" className="select" value={form.party} onChange={set("party")} {...describe("res-party", err("party"))}>
                    <option value="">{t("res.partyPh")}</option>
                    {PARTY_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p === "7-10" ? t("res.party710") : p === "10+" ? t("res.party10") : p}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="res-occasion" label={t("res.occasion")}>
                  <select id="res-occasion" className="select" value={form.occasion} onChange={set("occasion")}>
                    {OCCASIONS.map((o) => (
                      <option key={o} value={o}>
                        {OCCASION_TEXT[o][lang]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field id="res-name" label={t("bag.name")} error={err("name")}>
                <input id="res-name" className="input" autoComplete="name" maxLength={40} value={form.name} onChange={set("name")} {...describe("res-name", err("name"))} />
              </Field>
              <Field id="res-phone" label={t("bag.phone")} error={err("phone")} hint={t("bag.phoneHint")}>
                <input id="res-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} {...describe("res-phone", err("phone"), true)} />
              </Field>
              <Field id="res-notes" label={t("res.notes")}>
                <textarea id="res-notes" className="textarea" rows={2} maxLength={300} placeholder={t("res.notesPh")} value={form.notes} onChange={set("notes")} />
              </Field>

              {netErr && (
                <p className="field-error" role="alert">
                  {t("bag.sendError")}
                </p>
              )}

              <div className="bag-submit-stack">
                <button type="submit" className={`btn btn-primary btn-block btn-lg${busy ? " is-loading" : ""}`} disabled={busy}>
                  {busy ? <Spinner size={18} /> : <IconCalendar size={18} />}
                  <span>{t("res.sendDirect")}</span>
                </button>
                <button type="button" className="btn btn-ghost btn-block" onClick={sendViaWhatsAppOnly} disabled={busy}>
                  <IconWhatsApp size={18} />
                  <span>{t("res.send")}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </>
  );
}
