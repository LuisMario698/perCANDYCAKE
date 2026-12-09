"use client";

import { useEffect, useId, useRef, useState } from "react";
import { availabilityLabel, isAvailableNow } from "@/lib/availability";
import type { NewLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { orderable, type MenuItem } from "@/lib/menu-types";
import { localNow } from "@shared/time";
import { DishPhoto } from "../DishPhoto";
import { IconChevron, IconClock, IconPlus } from "../Icons";
import { useLang } from "../LangProvider";
import { Stepper } from "../Sheet";

export function priceText(item: MenuItem, from: string, ask: string): string {
  if (item.variants.length) {
    const min = Math.min(...item.variants.map((v) => v.price));
    return `${from} ${money(min)}`;
  }
  return item.price === null ? ask : money(item.price);
}

/** Precio de la fila: los pasteles listan sus tamaños; sin tamaños, como cualquier platillo. */
export function rowPrice(item: MenuItem, isCake: boolean, from: string, ask: string): string {
  return isCake && item.variants.length ? item.variants.map((v) => money(v.price)).join(" · ") : priceText(item, from, ask);
}

export function ItemRow({
  item,
  categorySlug = "",
  isCake,
  inBag = 0,
  expanded = false,
  onToggle,
  onAdd,
}: {
  item: MenuItem;
  categorySlug?: string;
  isCake: boolean;
  inBag?: number;
  expanded?: boolean;
  onToggle?: () => void;
  onAdd?: (line: NewLine) => void;
}) {
  const { lang, t } = useLang();
  const uid = useId();
  const name = pick(item, "name", lang);
  const desc = pick(item, "desc", lang);
  const avail = availabilityLabel(item, lang);
  const canOrder = orderable(item);
  const price = rowPrice(item, isCake, t("menu.from"), t("menu.askPrice"));
  const isAsk = item.price === null && !item.variants.length;

  // Mantiene el contenido montado durante la transición de cierre (280ms) para animar con suavidad.
  const cardRef = useRef<HTMLLIElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const [variant, setVariant] = useState<number | null>(item.variants.length === 1 ? 0 : null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (expanded) {
      setClosing(true);
      setVariant(item.variants.length === 1 ? 0 : null);
      setQty(1);
      setNote("");
      setError(false);
      const scrollTimer = setTimeout(() => {
        const el = cardRef.current;
        if (!el || typeof window === "undefined") return;
        const rect = el.getBoundingClientRect();
        const bottomSafe = window.innerHeight - 92;
        if (rect.bottom > bottomSafe || rect.top < 118) {
          el.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
        }
      }, 240);
      return () => clearTimeout(scrollTimer);
    }
    const timer = setTimeout(() => setClosing(false), 300);
    return () => clearTimeout(timer);
  }, [expanded, item.variants.length]);

  const showDrawerContent = expanded || closing;
  const unit = item.variants.length ? (variant === null ? null : item.variants[variant].price) : item.price;
  const later = expanded && (item.avail_days || item.avail_from) && !isAvailableNow(item, localNow());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (item.variants.length && variant === null) {
      setError(true);
      document.getElementById(`${uid}-variants`)?.focus();
      return;
    }
    const v = variant === null ? null : item.variants[variant];
    onAdd?.({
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

  const summaryInner = (
    <>
      <span className="dish-body">
        {(item.badge || inBag > 0) && (
          <span className="dish-badges">
            {item.badge && <span className={`badge badge-${item.badge}`}>{t(`badge.${item.badge}`)}</span>}
            {inBag > 0 && (
              <span className="dish-inbag-pill">
                {inBag} {t("menu.inBag")}
              </span>
            )}
          </span>
        )}
        <span className="dish-name">{name}</span>
        {desc && <span className="dish-desc">{desc}</span>}
        <span className="dish-foot">
          <span className={`dish-price${isAsk ? " is-ask" : ""}`}>{price}</span>
          {avail && (
            <span className="dish-avail">
              <IconClock size={12} />
              <span>{avail}</span>
            </span>
          )}
        </span>
      </span>

      <span className="dish-media">
        <DishPhoto src={item.image} categorySlug={categorySlug} className="dish-thumb" />
        {item.sold_out ? (
          <span className="dish-soldout-tag">{t("menu.soldOut")}</span>
        ) : canOrder ? (
          <span className={`dish-trigger${expanded ? " is-open" : ""}${inBag > 0 && !expanded ? " has-qty" : ""}`} aria-hidden="true">
            {expanded ? <IconChevron size={16} /> : inBag > 0 ? inBag : <IconPlus size={16} strokeWidth={2.3} />}
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <li
      ref={cardRef}
      id={`dish-${item.id}`}
      className={`dish-card${expanded ? " is-expanded" : ""}${item.sold_out ? " is-soldout" : ""}${inBag > 0 ? " is-in-bag" : ""}`}
      onKeyDown={(e) => {
        if (expanded && e.key === "Escape") {
          e.stopPropagation();
          onToggle?.();
          btnRef.current?.focus();
        }
      }}
    >
      {canOrder ? (
        <button
          ref={btnRef}
          type="button"
          className="dish-btn"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={`${uid}-panel`}
          aria-label={`${t("menu.add")}: ${name}, ${price}`}
        >
          {summaryInner}
        </button>
      ) : (
        <div className="dish-btn is-static">{summaryInner}</div>
      )}

      {canOrder && (
        <div id={`${uid}-panel`} className="dish-drawer" aria-hidden={!expanded}>
          <div className="dish-drawer-inner">
            {showDrawerContent && (
              <form className="dish-expand-form" onSubmit={submit}>
                <div className="dish-expand-media">
                  <DishPhoto src={item.image} categorySlug={categorySlug} className="dish-expand-photo" priority={expanded} />
                </div>

                {desc && <p className="dish-expand-desc">{desc}</p>}

                {later && (
                  <p className="note-later">
                    <IconClock size={14} />
                    <span>
                      {t("add.later")} ({avail})
                    </span>
                  </p>
                )}

                {item.variants.length > 0 && (
                  <fieldset
                    className="field"
                    id={`${uid}-variants`}
                    tabIndex={-1}
                    data-invalid={error}
                    aria-describedby={error ? `${uid}-var-err` : undefined}
                  >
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

                <div className="dish-expand-actions">
                  <button type="submit" className="btn btn-primary btn-lg dish-submit-btn">
                    <span>{t("add.submit")}</span>
                    {unit !== null && <span className="btn-amount">{money(unit * qty)}</span>}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={onToggle}>
                    {t("common.close")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
