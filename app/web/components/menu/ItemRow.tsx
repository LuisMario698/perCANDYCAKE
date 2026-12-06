"use client";

import { availabilityLabel } from "@/lib/availability";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { orderable, type MenuItem } from "@/lib/menu-types";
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

export function ItemRow({ item, isCake, onPick }: { item: MenuItem; isCake: boolean; onPick: (item: MenuItem) => void }) {
  const { lang, t } = useLang();
  const name = pick(item, "name", lang);
  const desc = pick(item, "desc", lang);
  const avail = availabilityLabel(item, lang);
  const canOrder = orderable(item);
  const price = rowPrice(item, isCake, t("menu.from"), t("menu.askPrice"));

  const body = (
    <>
      {item.image && <img className="item-photo" src={item.image} alt="" loading="lazy" width={900} height={675} />}
      <span className="item-head">
        <span className="item-name">{name}</span>
        <span className="item-leader" aria-hidden="true" />
        <span className={`item-price${item.price === null && !item.variants.length ? " is-ask" : ""}`}>{price}</span>
      </span>
      {desc && <span className="item-desc">{desc}</span>}
      {(item.badge || avail || item.sold_out) && (
        <span className="item-meta">
          {item.badge && <span className={`badge badge-${item.badge}`}>{t(`badge.${item.badge}`)}</span>}
          {item.sold_out && <span className="badge badge-soldout">{t("menu.soldOut")}</span>}
          {avail && <span className="item-avail">{avail}</span>}
        </span>
      )}
    </>
  );

  return (
    <li className={`item${item.image ? " has-photo" : ""}${item.sold_out ? " is-soldout" : ""}`}>
      {canOrder ? (
        <button type="button" className="item-btn" onClick={() => onPick(item)} aria-label={`${t("menu.add")}: ${name}, ${price}`}>
          {body}
          <span className="item-add" aria-hidden="true">
            +
          </span>
        </button>
      ) : (
        <div className="item-btn is-static">{body}</div>
      )}
    </li>
  );
}
