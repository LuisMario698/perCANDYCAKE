import type { CartLine } from "./cart";
import { normalizePhone } from "./format";
import type { Key, Lang } from "./i18n";
import type { Order } from "./whatsapp";

export type Mode = "dine_in" | "pickup" | "delivery";
export type DineInType = "without_reservation" | "with_reservation";

export type OrderForm = {
  name: string;
  phone: string;
  dine_in_type: DineInType;
  party_size: number;
  reservation_ref: string;
  table_note: string;
  pickup_time: string;
  address: string;
  references: string;
  maps_url: string;
  cake_date: string;
  pay_with: string;
  notes: string;
};
export type FormErrors = Partial<Record<keyof OrderForm, Key>>;

export const emptyOrderForm: OrderForm = {
  name: "",
  phone: "",
  dine_in_type: "without_reservation",
  party_size: 2,
  reservation_ref: "",
  table_note: "",
  pickup_time: "",
  address: "",
  references: "",
  maps_url: "",
  cake_date: "",
  pay_with: "",
  notes: "",
};

/** Pesos enteros de lo que escribe el cliente: quita "$", espacios y comas de miles, y corta en el punto decimal. */
const toInt = (s: string) => {
  const whole = s.replace(/[$\s,]/g, "").split(".")[0];
  return /^\d+$/.test(whole) ? Number(whole) : null;
};

export function validateOrderForm(f: OrderForm, mode: Mode, ctx: { hasCake: boolean; total: number; today: string }): FormErrors {
  const e: FormErrors = {};
  const name = f.name.trim();
  if (!name || [...name].length > 40) e.name = "err.name";
  if (!normalizePhone(f.phone)) e.phone = "err.phone";
  if (mode === "dine_in") {
    if (!Number.isInteger(f.party_size) || f.party_size < 1 || f.party_size > 20) e.party_size = "err.party_size";
    if (f.dine_in_type === "with_reservation" && f.reservation_ref.trim().length < 2) e.reservation_ref = "err.reservationRef";
  }
  if (mode === "pickup" && !/^\d{2}:\d{2}$/.test(f.pickup_time)) e.pickup_time = "err.pickupTime";
  if (mode === "delivery" && f.address.trim().length < 5) e.address = "err.address";
  if (ctx.hasCake && !(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(f.cake_date) && f.cake_date.slice(0, 10) >= ctx.today)) e.cake_date = "err.cakeDate";
  if (f.pay_with.trim()) {
    const n = toInt(f.pay_with);
    if (n === null || n < ctx.total) e.pay_with = "err.payWith";
  }
  return e;
}

function cakeDateText(v: string): string {
  const [d, time] = v.split("T");
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y} ${time}`;
}

/** Convierte la bolsa y el formulario al pedido que se manda por WhatsApp (nombres en español para el personal). */
export function toOrder(f: OrderForm, mode: Mode, lang: Lang, lines: CartLine[], hasCake: boolean): Order {
  return {
    mode,
    dine_in_type: mode === "dine_in" ? f.dine_in_type : undefined,
    party_size: mode === "dine_in" ? f.party_size : undefined,
    reservation_ref: mode === "dine_in" && f.dine_in_type === "with_reservation" ? f.reservation_ref.trim() : undefined,
    table_note: mode === "dine_in" && f.dine_in_type === "without_reservation" ? f.table_note.trim() || undefined : undefined,
    lang,
    customer: { name: f.name.trim(), phone: normalizePhone(f.phone) ?? f.phone },
    items: lines.map((l) => ({
      name: l.name_es,
      variant: l.variant_es,
      qty: l.qty,
      price: l.price,
      note: l.note ? (l.categorySlug === "pasteles" ? `Mensaje: ${l.note}` : l.note) : undefined,
    })),
    pickup_time: mode === "pickup" ? f.pickup_time : undefined,
    cake_date: hasCake && f.cake_date ? cakeDateText(f.cake_date) : undefined,
    address: mode === "delivery" ? f.address : undefined,
    references: mode === "delivery" ? f.references : undefined,
    maps_url: mode === "delivery" ? f.maps_url : undefined,
    pay_with: toInt(f.pay_with) ?? undefined,
    notes: f.notes,
  };
}
