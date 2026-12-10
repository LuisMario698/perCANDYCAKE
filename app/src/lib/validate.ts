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

export type OrderItemValue = {
  itemId: number;
  categorySlug: string;
  name_es: string;
  name_en: string;
  variant_es: string | null;
  variant_en: string | null;
  qty: number;
  price: number;
  note: string | null;
};

export type OrderMode = "dine_in" | "pickup" | "delivery";
export type DineInType = "with_reservation" | "without_reservation";

export type OrderCreateValue = {
  mode: OrderMode;
  dine_in_type: DineInType | null;
  reservation_ref: string | null;
  table_note: string | null;
  party_size: number | null;
  name: string;
  phone: string;
  lang: "es" | "en";
  items: OrderItemValue[];
  total: number;
  pickup_time: string | null;
  cake_date: string | null;
  address: string | null;
  references_text: string | null;
  maps_url: string | null;
  pay_with: number | null;
  notes: string;
};

export function validateOrderInput(input: unknown, today: string): Validation<OrderCreateValue> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const f: string[] = [];
  const mode = o.mode;
  if (mode !== "dine_in" && mode !== "pickup" && mode !== "delivery") f.push("mode");
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (len(name) < 1 || len(name) > 40) f.push("name");
  const rawPhone = typeof o.phone === "string" ? o.phone.trim() : "";
  const phone = rawPhone ? (normalizePhone(rawPhone) ?? "") : "";
  if (!phone) f.push("phone");
  const lang = o.lang === "en" ? "en" : "es";

  const items: OrderItemValue[] = [];
  const rawItems = o.items;
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 40) {
    f.push("items");
  } else {
    for (const raw of rawItems) {
      const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const nmEs = typeof x.name_es === "string" ? x.name_es.trim() : "";
      const nmEn = optText(x.name_en, 80);
      const varEs = optText(x.variant_es, 60);
      const varEn = optText(x.variant_en, 60);
      const note = optText(x.note, 140);
      const slug = optText(x.categorySlug, 40);
      if (
        !isInt(x.itemId, 1) ||
        len(nmEs) < 1 ||
        len(nmEs) > 80 ||
        nmEn === undefined ||
        varEs === undefined ||
        varEn === undefined ||
        note === undefined ||
        slug === undefined ||
        !isInt(x.qty, 1) ||
        (x.qty as number) > 99 ||
        !isInt(x.price, 0) ||
        (x.price as number) > 50000
      ) {
        f.push("items");
        break;
      }
      items.push({
        itemId: x.itemId as number,
        categorySlug: slug,
        name_es: nmEs,
        name_en: nmEn || nmEs,
        variant_es: varEs || null,
        variant_en: varEn || null,
        qty: x.qty as number,
        price: x.price as number,
        note: note || null,
      });
    }
  }

  const total = items.reduce((s, l) => s + l.qty * l.price, 0);
  const hasCake = items.some((l) => l.categorySlug === "pasteles");

  const pickup_time = mode === "pickup" ? (typeof o.pickup_time === "string" ? o.pickup_time.trim() : "") : "";
  if (mode === "pickup" && !HM.test(pickup_time)) f.push("pickup_time");

  let dine_in_type: DineInType | null = null;
  let reservation_ref: string | null = null;
  let table_note: string | null = null;
  let party_size: number | null = null;
  if (mode === "dine_in") {
    if (o.dine_in_type === "with_reservation" || o.dine_in_type === "without_reservation") {
      dine_in_type = o.dine_in_type;
    } else {
      f.push("dine_in_type");
    }
    if (isInt(o.party_size, 1) && (o.party_size as number) <= 20) {
      party_size = o.party_size as number;
    } else {
      f.push("party_size");
    }
    if (dine_in_type === "with_reservation") {
      const refText = optText(o.reservation_ref, 80);
      if (refText === undefined || len(refText) < 2) f.push("reservation_ref");
      else reservation_ref = refText;
    } else {
      const tbl = optText(o.table_note, 80);
      if (tbl === undefined) f.push("table_note");
      else table_note = tbl || null;
    }
  }

  const address = mode === "delivery" ? optText(o.address, 240) : "";
  if (mode === "delivery" && (address === undefined || len(address) < 5)) f.push("address");
  const references_text = mode === "delivery" ? optText(o.references, 200) : "";
  if (references_text === undefined) f.push("references");
  const maps_url = mode === "delivery" ? optText(o.maps_url, 300) : "";
  if (maps_url === undefined) f.push("maps_url");

  const rawCake = emptyToNull(o.cake_date ?? null);
  let cake_date: string | null = null;
  if (hasCake) {
    if (typeof rawCake !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(rawCake) || rawCake.slice(0, 10) < today) {
      f.push("cake_date");
    } else {
      cake_date = rawCake;
    }
  } else if (typeof rawCake === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(rawCake)) {
    cake_date = rawCake;
  }

  const rawPay = emptyToNull(o.pay_with ?? null);
  let pay_with: number | null = null;
  if (rawPay !== null) {
    if (!isInt(rawPay, total) || (rawPay as number) > 100000) f.push("pay_with");
    else pay_with = rawPay as number;
  }

  const notes = optText(o.notes, 300);
  if (notes === undefined) f.push("notes");

  if (f.length) return { ok: false, fields: [...new Set(f)] };
  return {
    ok: true,
    value: {
      mode: mode as OrderMode,
      dine_in_type,
      reservation_ref,
      table_note,
      party_size,
      name,
      phone,
      lang,
      items,
      total,
      pickup_time: mode === "pickup" ? pickup_time : null,
      cake_date,
      address: mode === "delivery" ? address! : null,
      references_text: mode === "delivery" ? references_text! || null : null,
      maps_url: mode === "delivery" ? maps_url! || null : null,
      pay_with,
      notes: notes!,
    },
  };
}

const RES_PARTY = ["1", "2", "3", "4", "5", "6", "7-10", "10+"] as const;
const RES_OCCASIONS = ["none", "birthday", "anniversary", "family", "business", "other"] as const;

export type ReservationCreateValue = {
  name: string;
  phone: string;
  lang: "es" | "en";
  res_date: string;
  res_time: string;
  party: string;
  occasion: string;
  notes: string;
};

export function validateReservationInput(input: unknown, today: string): Validation<ReservationCreateValue> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const f: string[] = [];
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (len(name) < 1 || len(name) > 40) f.push("name");
  const rawPhone = typeof o.phone === "string" ? o.phone.trim() : "";
  const phone = rawPhone ? (normalizePhone(rawPhone) ?? "") : "";
  if (!phone) f.push("phone");
  const lang = o.lang === "en" ? "en" : "es";
  const res_date = typeof o.date === "string" ? o.date.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(res_date) || res_date < today) f.push("date");
  const res_time = typeof o.time === "string" ? o.time.trim() : "";
  if (!HM.test(res_time) || res_time < "13:00" || res_time > "21:00") f.push("time");
  const party = typeof o.party === "string" ? o.party : "";
  if (!(RES_PARTY as readonly string[]).includes(party)) f.push("party");
  const occasion = typeof o.occasion === "string" && (RES_OCCASIONS as readonly string[]).includes(o.occasion) ? o.occasion : "none";
  const notes = optText(o.notes, 300);
  if (notes === undefined) f.push("notes");

  if (f.length) return { ok: false, fields: [...new Set(f)] };
  return { ok: true, value: { name, phone, lang, res_date, res_time, party, occasion, notes: notes! } };
}
