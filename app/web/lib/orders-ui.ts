import type { Lang } from "./i18n";

export type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";
export type ReservationStatus = "pending" | "confirmed" | "seated" | "cancelled";

export const ORDER_TOKEN_KEY = "cc_order_token";
export const RES_TOKEN_KEY = "cc_res_token";

export type OrderItemPayload = {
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

export type PublicOrderState = {
  code: string;
  mode: OrderMode;
  dine_in_type?: DineInType | null;
  reservation_ref?: string | null;
  table_note?: string | null;
  party_size?: number | null;
  status: OrderStatus;
  total: number;
  items: OrderItemPayload[];
  pickup_time: string | null;
  cake_date: string | null;
  address: string | null;
  created_at: string;
  preparing_at: string | null;
  ready_at: string | null;
};

export type AdminOrderEntry = {
  id: number;
  day: string;
  code: string;
  mode: OrderMode;
  dine_in_type?: DineInType | null;
  reservation_ref?: string | null;
  table_note?: string | null;
  party_size?: number | null;
  name: string;
  phone: string;
  lang: Lang;
  items: OrderItemPayload[];
  total: number;
  pickup_time: string | null;
  cake_date: string | null;
  address: string | null;
  references_text: string | null;
  maps_url: string | null;
  pay_with: number | null;
  notes: string;
  status: OrderStatus;
  created_at: string;
  preparing_at: string | null;
  ready_at: string | null;
  closed_at: string | null;
  elapsed_min: number;
};

export type AdminReservationEntry = {
  id: number;
  code: string;
  name: string;
  phone: string;
  lang: Lang;
  res_date: string;
  res_time: string;
  party: string;
  occasion: string;
  notes: string;
  status: ReservationStatus;
  created_at: string;
  closed_at: string | null;
};

export const isOrderClosed = (s: OrderStatus) => s === "completed" || s === "cancelled";

export function orderStepIndex(s: OrderStatus): number {
  if (s === "new") return 0;
  if (s === "preparing") return 1;
  if (s === "ready" || s === "completed") return 2;
  return -1;
}

/** Mensaje profesional al cliente desde el panel de comandas, sin emojis. */
export function buildOrderCustomerMessage(o: Pick<AdminOrderEntry, "lang" | "code" | "name" | "mode" | "status">): string {
  if (o.lang === "en") {
    if (o.status === "ready") {
      if (o.mode === "dine_in") return `Hi ${o.name}, your Candy Cake order ${o.code} is ready to be served at your table.`;
      return o.mode === "delivery"
        ? `Hi ${o.name}, your Candy Cake order ${o.code} is ready and on its way.`
        : `Hi ${o.name}, your Candy Cake order ${o.code} is ready for pickup.`;
    }
    return `Hi ${o.name}, we received your Candy Cake order ${o.code} and are preparing it now.`;
  }
  if (o.status === "ready") {
    if (o.mode === "dine_in") return `Hola ${o.name}, tu pedido ${o.code} en Candy Cake está listo para servirse en mesa.`;
    return o.mode === "delivery"
      ? `Hola ${o.name}, tu pedido ${o.code} de Candy Cake está listo y va en camino.`
      : `Hola ${o.name}, tu pedido ${o.code} de Candy Cake ya está listo para recoger.`;
  }
  return `Hola ${o.name}, recibimos tu pedido ${o.code} en Candy Cake y ya lo estamos preparando.`;
}

export function buildReservationCustomerMessage(r: Pick<AdminReservationEntry, "lang" | "code" | "name" | "res_date" | "res_time" | "party">): string {
  return r.lang === "en"
    ? `Hi ${r.name}, your booking ${r.code} at Candy Cake is confirmed for ${r.res_date} at ${r.res_time} (${r.party} guests).`
    : `Hola ${r.name}, tu reservación ${r.code} en Candy Cake queda confirmada para el ${r.res_date} a las ${r.res_time} (${r.party} personas).`;
}

export function formatCakeDate(iso: string): string {
  const [d, hm] = iso.split("T");
  if (!d) return iso;
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}${hm ? ` · ${hm}` : ""}`;
}

export type PublicReservationSnap = {
  code: string;
  status: ReservationStatus;
  res_date?: string;
  res_time?: string;
  party?: string;
  waHref: string;
};

const ORD_SNAP_PREFIX = "cc_ord_snap_";
const RES_SNAP_PREFIX = "cc_res_snap_";
const BADGE_CACHE_PREFIX = "cc_hdr_badge_";
const BADGE_TTL_MS = 20_000;

export function saveOrderSnapshot(token: string, state: PublicOrderState): void {
  try {
    if (!token) return;
    sessionStorage.setItem(`${ORD_SNAP_PREFIX}${token}`, JSON.stringify(state));
  } catch {}
}

export function loadOrderSnapshot(token: string): PublicOrderState | null {
  try {
    if (!token) return null;
    const raw = sessionStorage.getItem(`${ORD_SNAP_PREFIX}${token}`);
    return raw ? (JSON.parse(raw) as PublicOrderState) : null;
  } catch {
    return null;
  }
}

export function clearOrderSnapshot(token: string): void {
  try {
    if (token) sessionStorage.removeItem(`${ORD_SNAP_PREFIX}${token}`);
  } catch {}
}

export function saveReservationSnapshot(token: string, snap: PublicReservationSnap): void {
  try {
    if (!token) return;
    sessionStorage.setItem(`${RES_SNAP_PREFIX}${token}`, JSON.stringify(snap));
  } catch {}
}

export function loadReservationSnapshot(token: string): PublicReservationSnap | null {
  try {
    if (!token) return null;
    const raw = sessionStorage.getItem(`${RES_SNAP_PREFIX}${token}`);
    return raw ? (JSON.parse(raw) as PublicReservationSnap) : null;
  } catch {
    return null;
  }
}

export function clearReservationSnapshot(token?: string): void {
  try {
    if (token) sessionStorage.removeItem(`${RES_SNAP_PREFIX}${token}`);
  } catch {}
}

export function saveHeaderBadge(kind: "order" | "queue", token: string, value: { token: string; code: string } | null): void {
  try {
    sessionStorage.setItem(`${BADGE_CACHE_PREFIX}${kind}`, JSON.stringify({ forToken: token, value, ts: Date.now() }));
  } catch {}
}

export function loadHeaderBadge(kind: "order" | "queue", token: string): { token: string; code: string } | null | undefined {
  try {
    const raw = sessionStorage.getItem(`${BADGE_CACHE_PREFIX}${kind}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { forToken: string; value: { token: string; code: string } | null; ts: number };
    if (parsed.forToken !== token || Date.now() - parsed.ts > BADGE_TTL_MS) return undefined;
    return parsed.value;
  } catch {
    return undefined;
  }
}
