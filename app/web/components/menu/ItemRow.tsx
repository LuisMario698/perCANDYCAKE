"use client";

import { availabilityLabel } from "@/lib/availability";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { orderable, type MenuItem } from "@/lib/menu-types";
import { DishPhoto } from "../DishPhoto";
import { IconClock, IconPlus } from "../Icons";
import { useLang } from "../LangProvider";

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

/** Fila compacta del platillo: al tocarla se abre el Bottom Sheet de selección. */
export function ItemRow({
  item,
  categorySlug = "",
  isCake,
  inBag = 0,
  active = false,
  onOpen,
}: {
  item: MenuItem;
  categorySlug?: string;
  isCake: boolean;
  inBag?: number;
  active?: boolean;
  onOpen?: () => void;
}) {
  const { lang, t } = useLang();
  const name = pick(item, "name", lang);
  const desc = pick(item, "desc", lang);
  const avail = availabilityLabel(item, lang);
  const canOrder = orderable(item);
  const price = rowPrice(item, isCake, t("menu.from"), t("menu.askPrice"));
  const isAsk = item.price === null && !item.variants.length;

  const inner = (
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
          <span className={`dish-trigger${inBag > 0 ? " has-qty" : ""}`} aria-hidden="true">
            {inBag > 0 ? inBag : <IconPlus size={16} strokeWidth={2.3} />}
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <li
      id={`dish-${item.id}`}
      className={`dish-card${active ? " is-active" : ""}${item.sold_out ? " is-soldout" : ""}${inBag > 0 ? " is-in-bag" : ""}`}
    >
      {canOrder ? (
        <button type="button" className="dish-btn" onClick={onOpen} aria-haspopup="dialog" aria-label={`${t("menu.add")}: ${name}, ${price}`}>
          {inner}
        </button>
      ) : (
        <div className="dish-btn is-static">{inner}</div>
      )}
    </li>
  );
}
