"use client";

import { useId, useRef, useState } from "react";
import { availabilityLabel, isAvailableNow } from "@/lib/availability";
import type { NewLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import type { MenuItem } from "@/lib/menu-types";
import { localNow } from "@shared/time";
import { DishPhoto } from "../DishPhoto";
import { IconClock, IconClose } from "../Icons";
import { useLang } from "../LangProvider";
import { Sheet, Stepper } from "../Sheet";
import { priceText } from "./ItemRow";

export type ProductSelection = { item: MenuItem; categorySlug: string; isCake: boolean };

/** Bottom Sheet del producto: foto, variantes, cantidad, nota de cocina y botón fijo para agregar. */
export function ProductSheet({
  selection,
  onClose,
  onAdd,
}: {
  selection: ProductSelection | null;
  onClose: () => void;
  onAdd: (line: NewLine) => void;
}) {
  const { lang, t } = useLang();
  // Conserva el último producto para que el contenido siga visible durante la animación de salida.
  const last = useRef<ProductSelection | null>(selection);
  if (selection) last.current = selection;
  const shown = selection ?? last.current;

  return (
    <Sheet
      open={Boolean(selection)}
      onClose={onClose}
      label={shown ? pick(shown.item, "name", lang) : t("menu.add")}
      className="sheet-product"
      alwaysBottom
    >
      {shown && <ProductForm key={shown.item.id} {...shown} onClose={onClose} onAdd={onAdd} closeLabel={t("common.close")} />}
    </Sheet>
  );
}

function ProductForm({
  item,
  categorySlug,
  isCake,
  onClose,
  onAdd,
  closeLabel,
}: ProductSelection & { onClose: () => void; onAdd: (line: NewLine) => void; closeLabel: string }) {
  const { lang, t } = useLang();
  const uid = useId();
  const name = pick(item, "name", lang);
  const desc = pick(item, "desc", lang);
  const avail = availabilityLabel(item, lang);
  const later = Boolean((item.avail_days || item.avail_from) && !isAvailableNow(item, localNow()));

  const [variant, setVariant] = useState<number | null>(item.variants.length === 1 ? 0 : null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);

  const unit = item.variants.length ? (variant === null ? null : item.variants[variant].price) : item.price;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (item.variants.length && variant === null) {
      setError(true);
      document.getElementById(`${uid}-variants`)?.focus();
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
    <form className="product-sheet" onSubmit={submit} noValidate>
      <div className="product-hero" data-sheet-drag>
        <DishPhoto src={item.image} categorySlug={categorySlug} className="product-hero-photo" priority />
        <button type="button" className="product-close liquid-glass-pill" onClick={onClose} aria-label={closeLabel} data-skip-focus>
          <IconClose size={16} />
        </button>
        {item.badge && <span className={`badge badge-${item.badge} product-hero-badge glass-chip`}>{t(`badge.${item.badge}`)}</span>}
      </div>

      <div className="product-body">
        <header className="product-head">
          <h2 className="product-title">{name}</h2>
          <p className="product-price">{priceText(item, t("menu.from"), t("menu.askPrice"))}</p>
        </header>
        {desc && <p className="product-desc">{desc}</p>}

        {later && (
          <p className="note-later">
            <IconClock size={14} />
            <span>
              {t("add.later")} ({avail})
            </span>
          </p>
        )}

        {item.variants.length > 0 && (
          <fieldset className="field" id={`${uid}-variants`} tabIndex={-1} data-invalid={error} aria-describedby={error ? `${uid}-var-err` : undefined}>
            <legend className="label">{isCake ? t("add.size") : t("add.choose")}</legend>
            <div className="options">
              {item.variants.map((v, idx) => (
                <label key={idx} className="option">
                  <input
                    type="radio"
                    name={`${uid}-variant`}
                    checked={variant === idx}
                    onChange={() => {
                      setVariant(idx);
                      setError(false);
                    }}
                  />
                  <span className="option-label">{pick(v, "label", lang)}</span>
                  <span className="option-price">{money(v.price)}</span>
                </label>
              ))}
            </div>
            {error && (
              <p className="field-error" id={`${uid}-var-err`}>
                {t("add.chooseError")}
              </p>
            )}
          </fieldset>
        )}

        <div className="field field-row qty-box">
          <span className="label">{t("add.qty")}</span>
          <Stepper value={qty} onChange={setQty} min={1} labels={{ less: t("add.less"), more: t("add.more") }} />
        </div>

        <div className="field">
          <label htmlFor={`${uid}-note`}>{isCake ? t("add.cakeNote") : t("add.note")}</label>
          <input
            id={`${uid}-note`}
            className="input"
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isCake ? t("add.cakeNotePh") : t("add.notePh")}
          />
        </div>
      </div>

      <footer className="product-foot liquid-glass-bar">
        <button type="submit" className="btn btn-primary btn-lg btn-block product-submit">
          <span>{t("add.submit")}</span>
          {unit !== null && <span className="btn-amount">{money(unit * qty)}</span>}
        </button>
      </footer>
    </form>
  );
}
