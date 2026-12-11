"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, notifyLiveSync, type Config } from "@/lib/api";
import { total as cartTotal, hasCake as cartHasCake, setQty, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { emptyOrderForm, toOrder, validateOrderForm, type DineInType, type FormErrors, type Mode, type OrderForm } from "@/lib/order-form";
import {
  loadHeaderBadge,
  loadReservationSnapshot,
  ORDER_TOKEN_KEY,
  RES_TOKEN_KEY,
  saveHeaderBadge,
  saveOrderSnapshot,
  type OrderItemPayload,
  type OrderStatus,
} from "@/lib/orders-ui";
import { TOKEN_KEY as QUEUE_TOKEN_KEY } from "@/lib/queue-ui";
import { buildOrderMessage, waLink } from "@/lib/whatsapp";
import { localNow } from "@shared/time";
import { Field } from "../Field";
import { IconCalendar, IconClose, IconMapPin, IconReceipt, IconStore, IconUsers, IconUtensils, IconWhatsApp } from "../Icons";
import { useLang } from "../LangProvider";
import { GlassConfirmOrb } from "../LiquidGlassFeedback";
import { Sheet, Stepper } from "../Sheet";
import { Spinner } from "../Skeleton";

const CUSTOMER_KEY = "cc_customer";

const parseWhole = (s: string): number | null => {
  const whole = s.replace(/[$\s,]/g, "").split(".")[0];
  return /^\d+$/.test(whole) ? Number(whole) : null;
};

export function BagSheet({
  open,
  onClose,
  lines,
  setLines,
  config,
  onOrderCreated,
}: {
  open: boolean;
  onClose: () => void;
  lines: CartLine[];
  setLines: (l: CartLine[]) => void;
  config: Config | null;
  onOrderCreated?: (order: { token: string; code: string }) => void;
}) {
  const { lang, t } = useLang();
  const [mode, setMode] = useState<Mode>("pickup");
  const [form, setForm] = useState<OrderForm>(emptyOrderForm);
  const [linkedResCode, setLinkedResCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ code: string; token: string; waHref: string } | null>(null);
  const sending = useRef(false);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? "{}");
      setForm((f) => ({ ...f, name: c.name ?? "", phone: c.phone ?? "" }));
    } catch {}
  }, []);

  useEffect(() => {
    if (!open) {
      setCreated(null);
      setSubmitError("");
      return;
    }
    try {
      const resTok = localStorage.getItem(RES_TOKEN_KEY) ?? "";
      const resSnap = resTok ? loadReservationSnapshot(resTok) : null;
      if (resSnap && resSnap.status !== "cancelled" && resSnap.status !== "seated") {
        setLinkedResCode(resSnap.code);
        const partyNum = Number(resSnap.party);
        setForm((f) => ({
          ...f,
          reservation_ref: f.reservation_ref || `${resSnap.code}${resSnap.res_time ? ` · ${resSnap.res_time}` : ""}`,
          party_size: Number.isInteger(partyNum) && partyNum >= 1 && partyNum <= 20 ? partyNum : f.party_size,
        }));
      } else {
        setLinkedResCode(null);
      }
      const qTok = localStorage.getItem(QUEUE_TOKEN_KEY) ?? "";
      const qBadge = qTok ? loadHeaderBadge("queue", qTok) : null;
      if (qBadge) {
        setForm((f) => ({
          ...f,
          table_note: f.table_note || `${lang === "en" ? "Waitlist" : "Turno"} ${qBadge.code}`,
        }));
      }
    } catch {}
  }, [open, lang]);

  const total = cartTotal(lines);
  const hasCake = cartHasCake(lines);
  const set = (k: keyof OrderForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const setDineInType = (next: DineInType) => {
    setForm((f) => ({ ...f, dine_in_type: next }));
    if (errors.reservation_ref) setErrors((x) => ({ ...x, reservation_ref: undefined }));
  };
  const err = (k: keyof OrderForm) => (errors[k] ? t(errors[k]!) : undefined);
  const aria = (k: keyof OrderForm, hint = false) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": errors[k] ? `bag-${k}-err` : hint ? `bag-${k}-hint` : undefined,
  });

  const validate = () => {
    const today = localNow().day;
    const e = validateOrderForm(form, mode, { hasCake, total, today });
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      document.getElementById(`bag-${first}`)?.focus();
      return false;
    }
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ name: form.name.trim(), phone: form.phone.trim() }));
    return true;
  };

  const makeWaHref = () => {
    const msg = buildOrderMessage(toOrder(form, mode, lang, lines, hasCake));
    return waLink(config?.whatsapp_number ?? "526381165691", msg);
  };

  const submitDirect = async () => {
    setSubmitError("");
    if (!validate() || sending.current) return;
    sending.current = true;
    setBusy(true);
    const waHref = makeWaHref();
    const payloadItems: OrderItemPayload[] = lines.map((l) => ({
      itemId: l.itemId,
      categorySlug: l.categorySlug,
      name_es: l.name_es,
      name_en: l.name_en,
      variant_es: l.variant_es || null,
      variant_en: l.variant_en || null,
      qty: l.qty,
      price: l.price,
      note: l.note || null,
    }));
    const dineInTypeVal = mode === "dine_in" ? form.dine_in_type : null;
    const partyVal = mode === "dine_in" ? form.party_size : null;
    const resRefVal = mode === "dine_in" && form.dine_in_type === "with_reservation" ? form.reservation_ref.trim() : null;
    const tableVal = mode === "dine_in" && form.dine_in_type === "without_reservation" ? form.table_note.trim() || null : null;
    const pickupVal = mode === "pickup" ? form.pickup_time : null;
    const cakeVal = hasCake ? form.cake_date : null;
    const addrVal = mode === "delivery" ? form.address.trim() : null;
    try {
      const res = await api.post<{ code: string; token: string; status: OrderStatus; total: number }>("/api/orders", {
        mode,
        dine_in_type: dineInTypeVal,
        party_size: partyVal,
        reservation_ref: resRefVal,
        table_note: tableVal,
        name: form.name.trim(),
        phone: form.phone.trim(),
        lang,
        items: payloadItems.map((it) => ({
          ...it,
          variant_es: it.variant_es ?? "",
          variant_en: it.variant_en ?? "",
          note: it.note ?? "",
        })),
        pickup_time: pickupVal,
        cake_date: cakeVal,
        address: addrVal,
        references: mode === "delivery" ? form.references.trim() : null,
        maps_url: mode === "delivery" ? form.maps_url.trim() : null,
        pay_with: form.pay_with.trim() ? parseWhole(form.pay_with) : null,
        notes: form.notes.trim(),
      });
      localStorage.setItem(ORDER_TOKEN_KEY, res.token);
      saveOrderSnapshot(res.token, {
        code: res.code,
        mode,
        dine_in_type: dineInTypeVal,
        party_size: partyVal,
        reservation_ref: resRefVal,
        table_note: tableVal,
        status: res.status,
        total: res.total,
        items: payloadItems,
        pickup_time: pickupVal,
        cake_date: cakeVal,
        address: addrVal,
        created_at: new Date().toISOString(),
        preparing_at: null,
        ready_at: null,
      });
      saveHeaderBadge("order", res.token, { token: res.token, code: res.code });
      notifyLiveSync();
      onOrderCreated?.({ token: res.token, code: res.code });
      setLines([]);
      setForm((f) => ({ ...emptyOrderForm, name: f.name, phone: f.phone }));
      setCreated({ code: res.code, token: res.token, waHref });
    } catch {
      setSubmitError(t("bag.sendError"));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const sendViaWhatsAppOnly = () => {
    setSubmitError("");
    if (!validate()) return;
    const href = makeWaHref();
    window.open(href, "_blank", "noopener");
  };

  if (created) {
    return (
      <Sheet open={open} onClose={onClose} label={t("bag.sentTitle")} alwaysBottom>
        <div className="sent glass-celebrate-card">
          <GlassConfirmOrb size={62} />
          <p className="eyebrow">{t("ord.folio")}</p>
          <p className="sent-folio">{created.code}</p>
          <h2 className="h-sheet">{t("bag.sentTitle")}</h2>
          <p className="muted">{t("bag.sentBody")}</p>
          <div className="sent-actions">
            <Link href={`/pedido?t=${encodeURIComponent(created.token)}`} className="btn btn-primary btn-block btn-lg" onClick={onClose}>
              <IconReceipt size={18} />
              <span>{t("bag.trackCta")}</span>
            </Link>
            <a href={created.waHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-block">
              <IconWhatsApp size={18} />
              <span>{t("bag.alsoWa")}</span>
            </a>
            <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>
              {t("bag.clear")}
            </button>
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} label={t("bag.title")} alwaysBottom>
      <div className="bag">
        <div className="bag-top" data-sheet-drag>
          <h2 className="h-sheet">{t("bag.title")}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t("common.close")} data-skip-focus>
            <IconClose size={17} />
          </button>
        </div>

        {lines.length === 0 ? (
          <p className="muted bag-empty">{t("bag.empty")}</p>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submitDirect();
            }}
          >
            <ul className="bag-lines">
              {lines.map((l, i) => (
                <li key={`${l.itemId}-${l.variant_es}-${l.note}`} className="bag-line">
                  <div className="bag-line-text">
                    <span className="bag-line-name">{pick(l, "name", lang)}</span>
                    {l.variant_es && <span className="muted">{lang === "en" ? l.variant_en || l.variant_es : l.variant_es}</span>}
                    {l.note && <span className="bag-line-note">“{l.note}”</span>}
                  </div>
                  <Stepper value={l.qty} onChange={(q) => setLines(setQty(lines, i, q))} labels={{ less: t("add.less"), more: t("add.more") }} />
                  <span className="bag-line-price">{money(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
            <p className="bag-total">
              <span>{t("bag.total")}</span>
              <strong>{money(total)}</strong>
            </p>

            <div className="segmented is-3" role="group" aria-label={`${t("bag.dineIn")} / ${t("bag.pickup")} / ${t("bag.delivery")}`}>
              <button type="button" aria-pressed={mode === "dine_in"} onClick={() => setMode("dine_in")}>
                <IconUtensils size={15} />
                <span>{t("bag.dineIn")}</span>
              </button>
              <button type="button" aria-pressed={mode === "pickup"} onClick={() => setMode("pickup")}>
                <IconStore size={15} />
                <span>{t("bag.pickup")}</span>
              </button>
              <button type="button" aria-pressed={mode === "delivery"} onClick={() => setMode("delivery")}>
                <IconMapPin size={15} />
                <span>{t("bag.delivery")}</span>
              </button>
            </div>

            <div className="form-grid">
              {mode === "dine_in" && (
                <div className="dinein-box">
                  <span className="dinein-heading">{t("bag.dineInModeLabel")}</span>
                  <div className="dinein-choice-grid" role="radiogroup" aria-label={t("bag.dineInModeLabel")}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={form.dine_in_type === "without_reservation"}
                      className={`dinein-choice${form.dine_in_type === "without_reservation" ? " is-active" : ""}`}
                      onClick={() => setDineInType("without_reservation")}
                    >
                      <span className="dinein-choice-ico" aria-hidden="true">
                        <IconUsers size={16} />
                      </span>
                      <span className="dinein-choice-copy">
                        <strong>{t("bag.withoutRes")}</strong>
                        <small>{t("bag.withoutResSub")}</small>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={form.dine_in_type === "with_reservation"}
                      className={`dinein-choice${form.dine_in_type === "with_reservation" ? " is-active" : ""}`}
                      onClick={() => setDineInType("with_reservation")}
                    >
                      <span className="dinein-choice-ico" aria-hidden="true">
                        <IconCalendar size={16} />
                      </span>
                      <span className="dinein-choice-copy">
                        <strong>{t("bag.withRes")}</strong>
                        <small>{t("bag.withResSub")}</small>
                      </span>
                    </button>
                  </div>

                  <div className="field field-row qty-box" id="bag-party_size">
                    <span className="label">{t("bag.partySize")}</span>
                    <Stepper
                      value={form.party_size}
                      min={1}
                      max={20}
                      onChange={(n) => setForm((f) => ({ ...f, party_size: n }))}
                      labels={{ less: t("add.less"), more: t("add.more") }}
                    />
                  </div>

                  {form.dine_in_type === "with_reservation" ? (
                    <div className="dinein-subfields">
                      {linkedResCode && (
                        <p className="dinein-linked-pill">
                          <IconCalendar size={13} />
                          <span>
                            {t("bag.resDetected")}: <strong>{linkedResCode}</strong>
                          </span>
                        </p>
                      )}
                      <Field id="bag-reservation_ref" label={t("bag.resRef")} error={err("reservation_ref")}>
                        <input
                          id="bag-reservation_ref"
                          className="input"
                          placeholder={t("bag.resRefPh")}
                          maxLength={80}
                          value={form.reservation_ref}
                          onChange={set("reservation_ref")}
                          {...aria("reservation_ref")}
                        />
                      </Field>
                      <Link href="/reservar" className="dinein-helper-link" onClick={onClose}>
                        <IconCalendar size={14} />
                        <span>{t("bag.resCreateLink")}</span>
                      </Link>
                    </div>
                  ) : (
                    <div className="dinein-subfields">
                      <Field id="bag-table_note" label={t("bag.tableOrTurn")} hint={t("bag.walkInQueueHint")}>
                        <input
                          id="bag-table_note"
                          className="input"
                          placeholder={t("bag.tableOrTurnPh")}
                          maxLength={80}
                          value={form.table_note}
                          onChange={set("table_note")}
                        />
                      </Field>
                    </div>
                  )}
                </div>
              )}

              <Field id="bag-name" label={t("bag.name")} error={err("name")}>
                <input id="bag-name" className="input" autoComplete="name" value={form.name} onChange={set("name")} maxLength={40} {...aria("name")} />
              </Field>
              <Field id="bag-phone" label={t("bag.phone")} error={err("phone")} hint={t("bag.phoneHint")}>
                <input id="bag-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} {...aria("phone", true)} />
              </Field>

              {mode === "pickup" && (
                <Field id="bag-pickup_time" label={t("bag.pickupTime")} error={err("pickup_time")}>
                  <input id="bag-pickup_time" className="input" type="time" min="07:30" max="21:00" step={900} value={form.pickup_time} onChange={set("pickup_time")} {...aria("pickup_time")} />
                </Field>
              )}

              {mode === "delivery" && (
                <>
                  <Field id="bag-address" label={t("bag.address")} error={err("address")}>
                    <textarea id="bag-address" className="textarea" autoComplete="street-address" rows={2} value={form.address} onChange={set("address")} {...aria("address")} />
                  </Field>
                  <Field id="bag-references" label={t("bag.references")}>
                    <input id="bag-references" className="input" value={form.references} onChange={set("references")} />
                  </Field>
                  <Field id="bag-maps_url" label={t("bag.maps")}>
                    <input id="bag-maps_url" className="input" type="url" inputMode="url" value={form.maps_url} onChange={set("maps_url")} placeholder="https://maps.app.goo.gl/…" />
                  </Field>
                  {config && <p className="hint">{pick(config, "delivery_note", lang)}</p>}
                </>
              )}

              {hasCake && (
                <Field id="bag-cake_date" label={t("bag.cakeDate")} error={err("cake_date")} hint={t("bag.cake48")}>
                  <input id="bag-cake_date" className="input" type="datetime-local" min={`${localNow().day}T07:30`} value={form.cake_date} onChange={set("cake_date")} {...aria("cake_date", true)} />
                </Field>
              )}

              <Field id="bag-pay_with" label={t("bag.payWith")} error={err("pay_with")} hint={t("bag.payHint")}>
                <input id="bag-pay_with" className="input" inputMode="numeric" placeholder="$" value={form.pay_with} onChange={set("pay_with")} {...aria("pay_with", true)} />
              </Field>
              <Field id="bag-notes" label={t("bag.notes")}>
                <textarea id="bag-notes" className="textarea" rows={2} value={form.notes} onChange={set("notes")} maxLength={300} />
              </Field>
            </div>

            {submitError && (
              <p className="field-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="bag-submit-stack">
              <button type="submit" className={`btn btn-primary btn-block btn-lg${busy ? " is-loading" : ""}`} disabled={busy}>
                {busy ? <Spinner size={18} /> : <IconReceipt size={18} />}
                <span>{t("bag.sendDirect")}</span>
                <span className="btn-amount">{money(total)}</span>
              </button>

              <button type="button" className="btn btn-ghost btn-block" onClick={sendViaWhatsAppOnly} disabled={busy}>
                <IconWhatsApp size={18} />
                <span>{t("bag.sendWa")}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
}
