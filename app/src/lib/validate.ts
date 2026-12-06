import { normalizePhone } from "./phone";

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: string[] };

export type JoinFields = { name: string; party_size: number; phone: string; lang: "es" | "en" };

export function validateJoin(input: unknown, phoneRequired: boolean): Validation<JoinFields> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const fields: string[] = [];
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (name.length < 1 || [...name].length > 40) fields.push("name");
  const party = o.party_size;
  if (typeof party !== "number" || !Number.isInteger(party) || party < 1 || party > 20) fields.push("party_size");
  const rawPhone = typeof o.phone === "string" ? o.phone.trim() : "";
  let phone = "";
  if (rawPhone) {
    phone = normalizePhone(rawPhone) ?? "";
    if (!phone) fields.push("phone");
  } else if (phoneRequired) fields.push("phone");
  const lang = o.lang === undefined ? "es" : o.lang;
  if (lang !== "es" && lang !== "en") fields.push("lang");
  if (fields.length) return { ok: false, fields };
  return { ok: true, value: { name, party_size: party as number, phone, lang: lang as "es" | "en" } };
}

export const BADGES = ["signature", "favorito", "nuevo", "ninos", "ligero"] as const;
export const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const IMG = /^\/img\/[\w.-]+$/;

export type ItemValue = {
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

const len = (s: string) => [...s].length;
const isInt = (v: unknown, min = 0) => typeof v === "number" && Number.isInteger(v) && v >= min;
const optText = (v: unknown, max: number) => (v === undefined || v === null ? "" : typeof v === "string" && len(v) <= max ? v.trim() : undefined);
const emptyToNull = (v: unknown) => (v === "" ? null : v);

/** Valida un platillo completo (el PATCH combina primero lo guardado con lo nuevo). */
export function validateItem(input: unknown): Validation<ItemValue> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const f: string[] = [];
  const name_es = typeof o.name_es === "string" ? o.name_es.trim() : "";
  if (len(name_es) < 1 || len(name_es) > 80) f.push("name_es");
  const name_en = optText(o.name_en, 80);
  if (name_en === undefined) f.push("name_en");
  const desc_es = optText(o.desc_es, 500);
  if (desc_es === undefined) f.push("desc_es");
  const desc_en = optText(o.desc_en, 500);
  if (desc_en === undefined) f.push("desc_en");
  if (!isInt(o.category_id, 1)) f.push("category_id");
  const price = emptyToNull(o.price ?? null);
  if (price !== null && !isInt(price)) f.push("price");

  const variants: ItemValue["variants"] = [];
  const rawV = o.variants ?? [];
  if (!Array.isArray(rawV) || rawV.length > 12) f.push("variants");
  else {
    for (const v of rawV) {
      const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
      const le = typeof x.label_es === "string" ? x.label_es.trim() : "";
      const ln = optText(x.label_en, 60);
      if (len(le) < 1 || len(le) > 60 || ln === undefined || !isInt(x.price)) {
        f.push("variants");
        break;
      }
      variants.push({ label_es: le, label_en: ln, price: x.price as number });
    }
  }
  const badge = emptyToNull(o.badge ?? null);
  if (badge !== null && !(BADGES as readonly unknown[]).includes(badge)) f.push("badge");
  const days = emptyToNull(o.avail_days ?? null);
  let avail_days: string | null = null;
  if (days !== null) {
    const parts = typeof days === "string" ? days.split(",").map((d) => d.trim()) : [];
    if (!parts.length || parts.some((d) => !(DAYS as readonly string[]).includes(d))) f.push("avail_days");
    else avail_days = DAYS.filter((d) => parts.includes(d)).join(",");
  }
  const from = emptyToNull(o.avail_from ?? null);
  if (from !== null && !(typeof from === "string" && HM.test(from))) f.push("avail_from");
  const to = emptyToNull(o.avail_to ?? null);
  if (to !== null && !(typeof to === "string" && HM.test(to))) f.push("avail_to");
  const image = emptyToNull(o.image ?? null);
  if (image !== null && !(typeof image === "string" && IMG.test(image))) f.push("image");
  const visible = o.visible === undefined ? true : o.visible;
  if (typeof visible !== "boolean") f.push("visible");
  const sold_out = o.sold_out === undefined ? false : o.sold_out;
  if (typeof sold_out !== "boolean") f.push("sold_out");

  if (f.length) return { ok: false, fields: [...new Set(f)] };
  return {
    ok: true,
    value: {
      category_id: o.category_id as number,
      name_es,
      name_en: name_en!,
      desc_es: desc_es!,
      desc_en: desc_en!,
      price: price as number | null,
      variants,
      badge: badge as string | null,
      avail_days,
      avail_from: from as string | null,
      avail_to: to as string | null,
      image: image as string | null,
      visible: visible as boolean,
      sold_out: sold_out as boolean,
    },
  };
}

export type CategoryValue = { name_es: string; name_en: string; note_es: string; note_en: string; visible: boolean };

export function validateCategory(input: unknown): Validation<CategoryValue> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const f: string[] = [];
  const name_es = typeof o.name_es === "string" ? o.name_es.trim() : "";
  if (len(name_es) < 1 || len(name_es) > 60) f.push("name_es");
  const name_en = optText(o.name_en, 60);
  if (name_en === undefined) f.push("name_en");
  const note_es = optText(o.note_es, 300);
  if (note_es === undefined) f.push("note_es");
  const note_en = optText(o.note_en, 300);
  if (note_en === undefined) f.push("note_en");
  const visible = o.visible === undefined ? true : o.visible;
  if (typeof visible !== "boolean") f.push("visible");
  if (f.length) return { ok: false, fields: f };
  return { ok: true, value: { name_es, name_en: name_en!, note_es: note_es!, note_en: note_en!, visible: visible as boolean } };
}

export function slugify(s: string): string {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "categoria"
  );
}

export type SettingsPatch = Record<string, string>;

/** Valida un PUT de ajustes; devuelve los valores ya en formato de la tabla settings. */
export function validateSettings(input: unknown): Validation<SettingsPatch> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: SettingsPatch = {};
  const f: string[] = [];
  for (const [k, v] of Object.entries(o)) {
    switch (k) {
      case "queue_open":
        if (typeof v === "boolean") out[k] = v ? "1" : "0";
        else f.push(k);
        break;
      case "minutes_per_party":
        if (isInt(v, 1) && (v as number) <= 60) out[k] = String(v);
        else f.push(k);
        break;
      case "whatsapp_number": {
        const p = typeof v === "string" ? normalizePhone(v) : null;
        if (p) out[k] = p;
        else f.push(k);
        break;
      }
      case "delivery_note_es":
      case "delivery_note_en":
      case "hours_text_es":
      case "hours_text_en":
        if (typeof v === "string" && len(v) <= 300) out[k] = v.trim();
        else f.push(k);
        break;
      default:
        f.push(k);
    }
  }
  if (f.length) return { ok: false, fields: f };
  return { ok: true, value: out };
}
