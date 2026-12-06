"use client";

import { useEffect, useState } from "react";
import { availabilityLabel, isAvailableNow } from "@/lib/availability";
import type { NewLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import type { MenuItem } from "@/lib/menu-types";
import { localNow } from "@shared/time";
import { useLang } from "../LangProvider";
import { Sheet, Stepper } from "../Sheet";

export function AddSheet({ item, categorySlug, onClose, onAdd }: { item: MenuItem | null; categorySlug: string; onClose: () => void; onAdd: (l: NewLine) => void }) {
  const { lang, t } = useLang();
  const [variant, setVariant] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    setVariant(item && item.variants.length === 1 ? 0 : null);
    setQty(1);
    setNote("");
    setError(false);
  }, [item]);

  if (!item) return null;
  const isCake = categorySlug === "pasteles";
  const name = pick(item, "name", lang);
  const unit = item.variants.length ? (variant === null ? null : item.variants[variant].price) : item.price;
  const later = (item.avail_days || item.avail_from) && !isAvailableNow(item, localNow());

  const submit = () => {
    if (item.variants.length && variant === null) {
      setError(true);
      document.getElementById("variant-group")?.focus();
      return;
    }
    const v = variant === null ? null : item.variants[variant];
    onAdd({
      itemId: item.id,
      categorySlug,
      name_es: item.name_es,
      name_en: item.name_en || item.name_es,
      variant_es: v?.label_es,
      variant_en: v?.label_en || v?.label_es,
      price: unit ?? 0,
      qty,
      note: note.trim() || undefined,
    });
  };

  return (
    <Sheet open onClose={onClose} label={name}>
      <form
        className="add-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="add-title">
          <h2 className="h-sheet">{name}</h2>
          {pick(item, "desc", lang) && <p className="muted">{pick(item, "desc", lang)}</p>}
          {later && <p className="note-later">{t("add.later")} ({availabilityLabel(item, lang)})</p>}
        </div>

        {item.variants.length > 0 && (
          <fieldset className="field" id="variant-group" tabIndex={-1} data-invalid={error} aria-describedby={error ? "variant-err" : undefined}>
            <legend className="label">{isCake ? t("add.size") : t("add.choose")}</legend>
            <div className="options">
              {item.variants.map((v, i) => (
                <label key={i} className="option">
                  <input
                    type="radio"
                    name="variant"
                    checked={variant === i}
                    onChange={() => {
                      setVariant(i);
                      setError(false);
                    }}
                  />
                  <span className="option-label">{pick(v, "label", lang)}</span>
                  <span className="option-price">{money(v.price)}</span>
                </label>
              ))}
            </div>
            {error && (
              <p className="field-error" id="variant-err">
                {t("add.chooseError")}
              </p>
            )}
          </fieldset>
        )}

        <div className="field field-row">
          <span className="label">{t("add.qty")}</span>
          <Stepper value={qty} onChange={setQty} min={1} labels={{ less: t("add.less"), more: t("add.more") }} />
        </div>

        <div className="field">
          <label htmlFor="add-note">{isCake ? t("add.cakeNote") : t("add.note")}</label>
          <input id="add-note" className="input" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={isCake ? t("add.cakeNotePh") : t("add.notePh")} />
        </div>

        <button type="submit" className="btn btn-primary btn-block btn-lg">
          {t("add.submit")}
          {unit !== null && <span className="btn-amount">{money(unit * qty)}</span>}
        </button>
      </form>
    </Sheet>
  );
}
