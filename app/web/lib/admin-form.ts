import type { AdminItem } from "./menu-types";
import type { QueueStatus } from "./queue-ui";

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const DAY_LABEL: Record<string, string> = { mon: "Lun", tue: "Mar", wed: "Mié", thu: "Jue", fri: "Vie", sat: "Sáb", sun: "Dom" };
export const BADGES = ["signature", "favorito", "nuevo", "ninos", "ligero"] as const;

export type VariantDraft = { label_es: string; label_en: string; price: string };
export type ItemDraft = {
  category_id: number;
  name_es: string;
  name_en: string;
  desc_es: string;
  desc_en: string;
  price: string;
  variants: VariantDraft[];
  badge: string;
  days: string[];
  avail_from: string;
  avail_to: string;
  image: string;
  visible: boolean;
  sold_out: boolean;
};

export type ItemBody = {
  category_id: number;
  name_es: string;
  name_en: string;
  desc_es: string;
  desc_en: string;
  price: number | null;
  variants: { label_es: string; label_en: string; price: number }[];
  badge: string | null;
  avail_days: string | null;
  avail_from: string | null;
  avail_to: string | null;
  image: string | null;
  visible: boolean;
  sold_out: boolean;
};

export function draftFromItem(item?: AdminItem, categoryId = 0): ItemDraft {
  return {
    category_id: item?.category_id ?? categoryId,
    name_es: item?.name_es ?? "",
    name_en: item?.name_en ?? "",
    desc_es: item?.desc_es ?? "",
    desc_en: item?.desc_en ?? "",
    price: item?.price == null ? "" : String(item.price),
    variants: (item?.variants ?? []).map((v) => ({ label_es: v.label_es, label_en: v.label_en, price: String(v.price) })),
    badge: item?.badge ?? "",
    days: item?.avail_days ? item.avail_days.split(",") : [],
    avail_from: item?.avail_from ?? "",
    avail_to: item?.avail_to ?? "",
    image: item?.image ?? "",
    visible: item?.visible ?? true,
    sold_out: item?.sold_out ?? false,
  };
}

const PESOS = /^\d{1,6}$/;
const orNull = (s: string) => (s.trim() === "" ? null : s.trim());

/** Revisa lo mismo que el servidor para marcar el campo antes de enviar (sin nombre, precio negativo o con letras). */
export function toItemPayload(d: ItemDraft): { ok: true; body: ItemBody } | { ok: false; fields: string[] } {
  const fields: string[] = [];
  if (!d.name_es.trim()) fields.push("name_es");
  const price = d.price.trim();
  if (price && !PESOS.test(price)) fields.push("price");
  if (d.variants.some((v) => !v.label_es.trim() || !PESOS.test(v.price.trim()))) fields.push("variants");
  if (fields.length) return { ok: false, fields };
  return {
    ok: true,
    body: {
      category_id: d.category_id,
      name_es: d.name_es.trim(),
      name_en: d.name_en.trim(),
      desc_es: d.desc_es.trim(),
      desc_en: d.desc_en.trim(),
      price: price ? Number(price) : null,
      variants: d.variants.map((v) => ({ label_es: v.label_es.trim(), label_en: v.label_en.trim(), price: Number(v.price.trim()) })),
      badge: orNull(d.badge),
      avail_days: d.days.length ? DAYS.filter((x) => d.days.includes(x)).join(",") : null,
      avail_from: orNull(d.avail_from),
      avail_to: orNull(d.avail_to),
      image: orNull(d.image),
      visible: d.visible,
      sold_out: d.sold_out,
    },
  };
}

export type StaffAction = "called" | "seated" | "no_show" | "cancelled";

/** Botones de un toque por tarjeta; un lugar cerrado no tiene acciones. Llamar de nuevo reenvía el WhatsApp. */
export function queueActions(status: QueueStatus): StaffAction[] {
  return status === "waiting" || status === "called" ? ["called", "seated", "no_show", "cancelled"] : [];
}
