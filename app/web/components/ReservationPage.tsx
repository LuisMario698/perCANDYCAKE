"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Config } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import { emptyReservation, OCCASION_TEXT, OCCASIONS, PARTY_OPTIONS, timeSlots, toReservation, validateReservation, type ReservationForm } from "@/lib/reservation";
import { buildReservationMessage, waLink } from "@/lib/whatsapp";
import { localNow } from "@shared/time";
import { describe, Field } from "./Field";
import { useLang } from "./LangProvider";
import { PageHeader } from "./PageHeader";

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
  const [sent, setSent] = useState(false);
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(localNow().day);
    api.get<Config>("/api/config").then(setConfig).catch(() => {});
    try {
      const c = JSON.parse(localStorage.getItem("cc_customer") ?? "{}");
      setForm((f) => ({ ...f, name: c.name ?? "", phone: c.phone ?? "" }));
    } catch {}
  }, []);

  const set = (k: keyof ReservationForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => x.filter((f) => f !== k));
  };
  const err = (k: string) => (errors.includes(k) ? t(ERR[k]) : undefined);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateReservation(form, localNow().day);
    setErrors(found);
    if (found.length) {
      document.getElementById(`res-${found[0]}`)?.focus();
      return;
    }
    localStorage.setItem("cc_customer", JSON.stringify({ name: form.name.trim(), phone: form.phone.trim() }));
    window.open(waLink(config?.whatsapp_number ?? "526381165691", buildReservationMessage(toReservation(form, lang))), "_blank");
    setSent(true);
  };

  return (
    <>
      <PageHeader />
      <main className="page narrow form-page">
        <h1 className="h-display">{t("res.title")}</h1>
        <p className="lead">{t("res.lead")}</p>

        <aside className="callout">
          <h2 className="callout-title">{t("res.morningTitle")}</h2>
          <p>{t("res.morningBody")}</p>
          <Link href="/fila" className="btn btn-dark btn-sm">
            {t("res.morningCta")}
          </Link>
        </aside>

        {sent ? (
          <div className="done" role="status">
            <h2 className="h-sheet">{t("res.sentTitle")}</h2>
            <p className="muted">{t("res.sentBody")}</p>
            <button type="button" className="btn btn-ghost" onClick={() => { setSent(false); setForm((f) => ({ ...emptyReservation, name: f.name, phone: f.phone })); }}>
              {t("res.again")}
            </button>
          </div>
        ) : (
          <form className="form-grid" noValidate onSubmit={submit}>
            <Field id="res-name" label={t("bag.name")} error={err("name")}>
              <input id="res-name" className="input" autoComplete="name" maxLength={40} value={form.name} onChange={set("name")} {...describe("res-name", err("name"))} />
            </Field>
            <Field id="res-phone" label={t("bag.phone")} error={err("phone")} hint={t("bag.phoneHint")}>
              <input id="res-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} {...describe("res-phone", err("phone"), true)} />
            </Field>
            <div className="two-col">
              <Field id="res-date" label={t("res.date")} error={err("date")}>
                <input id="res-date" className="input" type="date" min={today} value={form.date} onChange={set("date")} {...describe("res-date", err("date"))} />
              </Field>
              <Field id="res-time" label={t("res.time")} error={err("time")}>
                <select id="res-time" className="select" value={form.time} onChange={set("time")} {...describe("res-time", err("time"))}>
                  <option value="">{t("res.timePh")}</option>
                  {timeSlots().map((s) => (
                    <option key={s} value={s}>
                      {timeLabel(s)}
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
            <Field id="res-notes" label={t("res.notes")}>
              <textarea id="res-notes" className="textarea" rows={3} maxLength={300} placeholder={t("res.notesPh")} value={form.notes} onChange={set("notes")} />
            </Field>
            <button type="submit" className="btn btn-whatsapp btn-block btn-lg">
              {t("res.send")}
            </button>
          </form>
        )}
      </main>
    </>
  );
}
