"use client";

import { useEffect, useState } from "react";
import { total as cartTotal, hasCake as cartHasCake, setQty, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import type { Config } from "@/lib/api";
import { pick } from "@/lib/i18n";
import { emptyOrderForm, toOrder, validateOrderForm, type FormErrors, type Mode, type OrderForm } from "@/lib/order-form";
import { buildOrderMessage, waLink } from "@/lib/whatsapp";
import { localNow } from "@shared/time";
import { useLang } from "../LangProvider";
import { Sheet, Stepper } from "../Sheet";

const CUSTOMER_KEY = "cc_customer";

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field" data-invalid={!!error}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {error && (
        <p className="field-error" id={`${id}-err`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function BagSheet({
  open,
  onClose,
  lines,
  setLines,
  config,
}: {
  open: boolean;
  onClose: () => void;
  lines: CartLine[];
  setLines: (l: CartLine[]) => void;
  config: Config | null;
}) {
  const { lang, t } = useLang();
  const [mode, setMode] = useState<Mode>("pickup");
  const [form, setForm] = useState<OrderForm>(emptyOrderForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [sent, setSent] = useState(false);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? "{}");
      setForm((f) => ({ ...f, name: c.name ?? "", phone: c.phone ?? "" }));
    } catch {}
  }, []);
  useEffect(() => {
    if (!open) setSent(false);
  }, [open]);

  const total = cartTotal(lines);
  const hasCake = cartHasCake(lines);
  const set = (k: keyof OrderForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const err = (k: keyof OrderForm) => (errors[k] ? t(errors[k]!) : undefined);
  const aria = (k: keyof OrderForm, hint = false) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": errors[k] ? `bag-${k}-err` : hint ? `bag-${k}-hint` : undefined,
  });

  const send = () => {
    const today = localNow().day;
    const e = validateOrderForm(form, mode, { hasCake, total, today });
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      document.getElementById(`bag-${first}`)?.focus();
      return;
    }
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ name: form.name.trim(), phone: form.phone.trim() }));
    const msg = buildOrderMessage(toOrder(form, mode, lang, lines, hasCake));
    window.open(waLink(config?.whatsapp_number ?? "526381165691", msg), "_blank");
    setSent(true);
  };

  if (sent) {
    return (
      <Sheet open={open} onClose={onClose} label={t("bag.sentTitle")}>
        <div className="sent">
          <h2 className="h-sheet">{t("bag.sentTitle")}</h2>
          <p className="muted">{t("bag.sentBody")}</p>
          <button
            type="button"
            className="btn btn-primary btn-block btn-lg"
            onClick={() => {
              setLines([]);
              setForm((f) => ({ ...emptyOrderForm, name: f.name, phone: f.phone }));
              onClose();
            }}
          >
            {t("bag.clear")}
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setSent(false)}>
            {t("bag.back")}
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} label={t("bag.title")}>
      <div className="bag">
        <div className="bag-top">
          <h2 className="h-sheet">{t("bag.title")}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} data-skip-focus>
            {t("common.close")}
          </button>
        </div>

        {lines.length === 0 ? (
          <p className="muted bag-empty">{t("bag.empty")}</p>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <ul className="bag-lines">
              {lines.map((l, i) => (
                <li key={`${l.itemId}-${l.variant_es}-${l.note}`} className="bag-line">
                  <div className="bag-line-text">
                    <span className="bag-line-name">{pick(l, "name", lang)}</span>
                    {l.variant_es && <span className="muted">{lang === "en" ? l.variant_en || l.variant_es : l.variant_es}</span>}
                    {l.note && <span className="muted">“{l.note}”</span>}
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

            <div className="segmented" role="group" aria-label={`${t("bag.pickup")} / ${t("bag.delivery")}`}>
              <button type="button" aria-pressed={mode === "pickup"} onClick={() => setMode("pickup")}>
                {t("bag.pickup")}
              </button>
              <button type="button" aria-pressed={mode === "delivery"} onClick={() => setMode("delivery")}>
                {t("bag.delivery")}
              </button>
            </div>

            <div className="form-grid">
              <Field id="bag-name" label={t("bag.name")} error={err("name")}>
                <input id="bag-name" className="input" autoComplete="name" value={form.name} onChange={set("name")} maxLength={40} {...aria("name")} />
              </Field>
              <Field id="bag-phone" label={t("bag.phone")} error={err("phone")} hint={t("bag.phoneHint")}>
                <input id="bag-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} {...aria("phone", true)} />
              </Field>

              {mode === "pickup" ? (
                <Field id="bag-pickup_time" label={t("bag.pickupTime")} error={err("pickup_time")}>
                  <input id="bag-pickup_time" className="input" type="time" min="07:30" max="21:00" step={900} value={form.pickup_time} onChange={set("pickup_time")} {...aria("pickup_time")} />
                </Field>
              ) : (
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

            <button type="submit" className="btn btn-whatsapp btn-block btn-lg">
              {t("bag.send")}
            </button>
          </form>
        )}
      </div>
    </Sheet>
  );
}
