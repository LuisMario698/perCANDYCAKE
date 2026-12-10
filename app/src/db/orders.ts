import { randomToken, sha256Hex } from "../lib/crypto";
import { localNow } from "../lib/time";
import type { DineInType, OrderCreateValue, OrderItemValue, OrderMode, ReservationCreateValue } from "../lib/validate";

export type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";
export const ACTIVE_ORDER_STATUSES: OrderStatus[] = ["new", "preparing", "ready"];
export const ORDER_STAFF_TARGETS: OrderStatus[] = ["preparing", "ready", "completed", "cancelled"];

export type ReservationStatus = "pending" | "confirmed" | "seated" | "cancelled";
export const RES_STAFF_TARGETS: ReservationStatus[] = ["confirmed", "seated", "cancelled"];

type OrderRow = {
  id: number;
  day: string;
  code: string;
  mode: OrderMode;
  dine_in_type: DineInType | null;
  reservation_ref: string | null;
  table_note: string | null;
  party_size: number | null;
  name: string;
  phone: string;
  lang: "es" | "en";
  items: string;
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
};

export type PublicOrderStatus = {
  code: string;
  mode: OrderMode;
  dine_in_type: DineInType | null;
  reservation_ref: string | null;
  table_note: string | null;
  party_size: number | null;
  status: OrderStatus;
  total: number;
  items: OrderItemValue[];
  pickup_time: string | null;
  cake_date: string | null;
  address: string | null;
  created_at: string;
  preparing_at: string | null;
  ready_at: string | null;
};

export type AdminOrder = Omit<OrderRow, "items"> & {
  items: OrderItemValue[];
  elapsed_min: number;
};

function parseItems(raw: string): OrderItemValue[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Purga datos personales de comandas y reservaciones de hace más de 7 días. */
export async function purgeOldOrdersAndReservations(db: D1Database, today: string): Promise<void> {
  await db.batch([
    db
      .prepare("UPDATE orders SET name = '—', phone = '', address = NULL, references_text = NULL, maps_url = NULL WHERE day < date(?1, '-7 days') AND name != '—'")
      .bind(today),
    db
      .prepare("UPDATE reservations SET name = '—', phone = '' WHERE res_date < date(?1, '-7 days') AND name != '—'")
      .bind(today),
  ]);
}

let lastPurgedDay = "";

/** Ejecuta la purga máximo una vez al día por instancia y fuera de la ruta crítica cuando hay ExecutionContext. */
export function schedulePurgeOldOrdersAndReservations(
  db: D1Database,
  today: string,
  ctx?: { waitUntil?: (promise: Promise<unknown>) => void },
): void {
  if (lastPurgedDay === today) return;
  lastPurgedDay = today;
  const task = purgeOldOrdersAndReservations(db, today).catch(() => {
    lastPurgedDay = "";
  });
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(task);
  }
}

export async function createOrder(
  db: D1Database,
  input: OrderCreateValue,
  now = new Date(),
): Promise<{ id: number; code: string; token: string; status: OrderStatus; total: number }> {
  const { day } = localNow(now);
  const token = randomToken();
  const row = await db
    .prepare(
      `INSERT INTO orders (
         day, code, token_hash, mode, dine_in_type, reservation_ref, table_note, party_size,
         name, phone, lang, items, total,
         pickup_time, cake_date, address, references_text, maps_url, pay_with, notes, status, created_at
       )
       VALUES (
         ?1, 'P-' || printf('%03d', (SELECT COUNT(*) FROM orders WHERE day = ?1) + 1), ?2, ?3, ?4, ?5, ?6, ?7,
         ?8, ?9, ?10, ?11, ?12,
         ?13, ?14, ?15, ?16, ?17, ?18, ?19, 'new', ?20
       )
       RETURNING id, code`,
    )
    .bind(
      day,
      await sha256Hex(token),
      input.mode,
      input.dine_in_type,
      input.reservation_ref,
      input.table_note,
      input.party_size,
      input.name,
      input.phone,
      input.lang,
      JSON.stringify(input.items),
      input.total,
      input.pickup_time,
      input.cake_date,
      input.address,
      input.references_text,
      input.maps_url,
      input.pay_with,
      input.notes,
      now.toISOString(),
    )
    .first<{ id: number; code: string }>();

  return { id: row!.id, code: row!.code, token, status: "new", total: input.total };
}

export async function orderStatusByToken(db: D1Database, token: string): Promise<PublicOrderStatus | null> {
  const row = await db
    .prepare("SELECT * FROM orders WHERE token_hash = ?")
    .bind(await sha256Hex(token))
    .first<OrderRow>();
  if (!row) return null;
  return {
    code: row.code,
    mode: row.mode,
    dine_in_type: row.dine_in_type,
    reservation_ref: row.reservation_ref,
    table_note: row.table_note,
    party_size: row.party_size,
    status: row.status,
    total: row.total,
    items: parseItems(row.items),
    pickup_time: row.pickup_time,
    cake_date: row.cake_date,
    address: row.address,
    created_at: row.created_at,
    preparing_at: row.preparing_at,
    ready_at: row.ready_at,
  };
}

export async function cancelOrderByToken(db: D1Database, token: string): Promise<"cancelled" | "locked" | "not_found"> {
  const hash = await sha256Hex(token);
  const r = await db
    .prepare("UPDATE orders SET status = 'cancelled', closed_at = ?2 WHERE token_hash = ?1 AND status = 'new'")
    .bind(hash, new Date().toISOString())
    .run();
  if ((r.meta.changes ?? 0) > 0) return "cancelled";
  const row = await db.prepare("SELECT status FROM orders WHERE token_hash = ?").bind(hash).first<{ status: OrderStatus }>();
  if (!row) return "not_found";
  return row.status === "cancelled" ? "cancelled" : "locked";
}

export async function listAdminOrders(db: D1Database, today: string, now = new Date()): Promise<AdminOrder[]> {
  const { results } = await db
    .prepare(
      `SELECT id, day, code, mode, dine_in_type, reservation_ref, table_note, party_size,
              name, phone, lang, items, total, pickup_time, cake_date,
              address, references_text, maps_url, pay_with, notes, status, created_at, preparing_at, ready_at, closed_at
       FROM orders
       WHERE status IN ('new','preparing','ready') OR day = ?1
       ORDER BY CASE status
                  WHEN 'new' THEN 0
                  WHEN 'preparing' THEN 1
                  WHEN 'ready' THEN 2
                  ELSE 3
                END,
                CASE WHEN status IN ('new','preparing','ready') THEN created_at END ASC,
                closed_at DESC, id DESC
       LIMIT 120`,
    )
    .bind(today)
    .all<OrderRow>();

  return results.map((r) => {
    const end = ACTIVE_ORDER_STATUSES.includes(r.status) ? now.getTime() : Date.parse(r.closed_at ?? now.toISOString());
    return {
      ...r,
      items: parseItems(r.items),
      elapsed_min: Math.max(0, Math.floor((end - Date.parse(r.created_at)) / 60000)),
    };
  });
}

const ORDER_FROM: Record<string, OrderStatus[]> = {
  preparing: ["new"],
  ready: ["new", "preparing"],
  completed: ["new", "preparing", "ready"],
  cancelled: ["new", "preparing", "ready"],
};

export async function transitionOrder(db: D1Database, id: number, to: string, now = new Date()): Promise<AdminOrder | null> {
  const from = ORDER_FROM[to];
  if (!from) throw new Error("bad_status");
  const iso = now.toISOString();
  const closes = to === "completed" || to === "cancelled";
  await db
    .prepare(
      `UPDATE orders SET status = ?2,
         preparing_at = CASE WHEN ?2 = 'preparing' THEN COALESCE(preparing_at, ?3) ELSE preparing_at END,
         ready_at = CASE WHEN ?2 = 'ready' THEN COALESCE(ready_at, ?3) ELSE ready_at END,
         closed_at = CASE WHEN ?4 = 1 THEN ?3 ELSE closed_at END
       WHERE id = ?1 AND status IN (${from.map((s) => `'${s}'`).join(",")})`,
    )
    .bind(id, to, iso, closes ? 1 : 0)
    .run();

  const row = await db
    .prepare(
      `SELECT id, day, code, mode, dine_in_type, reservation_ref, table_note, party_size,
              name, phone, lang, items, total, pickup_time, cake_date,
              address, references_text, maps_url, pay_with, notes, status, created_at, preparing_at, ready_at, closed_at
       FROM orders WHERE id = ?`,
    )
    .bind(id)
    .first<OrderRow>();
  if (!row) return null;
  const end = ACTIVE_ORDER_STATUSES.includes(row.status) ? now.getTime() : Date.parse(row.closed_at ?? iso);
  return {
    ...row,
    items: parseItems(row.items),
    elapsed_min: Math.max(0, Math.floor((end - Date.parse(row.created_at)) / 60000)),
  };
}

/* ── Reservaciones ─────────────────────────────────────── */

export type AdminReservation = {
  id: number;
  code: string;
  name: string;
  phone: string;
  lang: "es" | "en";
  res_date: string;
  res_time: string;
  party: string;
  occasion: string;
  notes: string;
  status: ReservationStatus;
  created_at: string;
  closed_at: string | null;
};

export async function createReservation(
  db: D1Database,
  input: ReservationCreateValue,
  now = new Date(),
): Promise<{ id: number; code: string; token: string; status: ReservationStatus }> {
  const token = randomToken();
  const row = await db
    .prepare(
      `INSERT INTO reservations (code, token_hash, name, phone, lang, res_date, res_time, party, occasion, notes, status, created_at)
       VALUES ('R-' || printf('%03d', (SELECT COUNT(*) FROM reservations WHERE res_date = ?1) + 1), ?2, ?3, ?4, ?5, ?1, ?6, ?7, ?8, ?9, 'pending', ?10)
       RETURNING id, code`,
    )
    .bind(
      input.res_date,
      await sha256Hex(token),
      input.name,
      input.phone,
      input.lang,
      input.res_time,
      input.party,
      input.occasion,
      input.notes,
      now.toISOString(),
    )
    .first<{ id: number; code: string }>();
  return { id: row!.id, code: row!.code, token, status: "pending" };
}

export async function reservationStatusByToken(db: D1Database, token: string) {
  return db
    .prepare("SELECT code, name, res_date, res_time, party, occasion, status, created_at FROM reservations WHERE token_hash = ?")
    .bind(await sha256Hex(token))
    .first<{ code: string; name: string; res_date: string; res_time: string; party: string; occasion: string; status: ReservationStatus; created_at: string }>();
}

export async function listAdminReservations(db: D1Database, today: string): Promise<AdminReservation[]> {
  const { results } = await db
    .prepare(
      `SELECT id, code, name, phone, lang, res_date, res_time, party, occasion, notes, status, created_at, closed_at
       FROM reservations
       WHERE res_date >= ?1
       ORDER BY CASE WHEN status IN ('pending','confirmed') THEN 0 ELSE 1 END,
                res_date ASC, res_time ASC, id ASC
       LIMIT 100`,
    )
    .bind(today)
    .all<AdminReservation>();
  return results;
}

const RES_FROM: Record<string, ReservationStatus[]> = {
  confirmed: ["pending"],
  seated: ["pending", "confirmed"],
  cancelled: ["pending", "confirmed"],
};

export async function transitionReservation(db: D1Database, id: number, to: string, now = new Date()): Promise<AdminReservation | null> {
  const from = RES_FROM[to];
  if (!from) throw new Error("bad_status");
  const iso = now.toISOString();
  const closes = to === "seated" || to === "cancelled";
  await db
    .prepare(
      `UPDATE reservations SET status = ?2, closed_at = CASE WHEN ?4 = 1 THEN ?3 ELSE closed_at END
       WHERE id = ?1 AND status IN (${from.map((s) => `'${s}'`).join(",")})`,
    )
    .bind(id, to, iso, closes ? 1 : 0)
    .run();
  return db
    .prepare("SELECT id, code, name, phone, lang, res_date, res_time, party, occasion, notes, status, created_at, closed_at FROM reservations WHERE id = ?")
    .bind(id)
    .first<AdminReservation>();
}

export async function adminSummaryCounts(db: D1Database, today: string) {
  const [q, o, r] = await db.batch([
    db.prepare("SELECT COUNT(*) AS n FROM queue WHERE day = ? AND status IN ('waiting','called')").bind(today),
    db.prepare("SELECT COUNT(*) AS active, COALESCE(SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END), 0) AS fresh FROM orders WHERE status IN ('new','preparing','ready')"),
    db.prepare("SELECT COUNT(*) AS n FROM reservations WHERE res_date >= ? AND status = 'pending'").bind(today),
  ]);
  const qr = (q.results?.[0] ?? { n: 0 }) as { n: number };
  const or = (o.results?.[0] ?? { active: 0, fresh: 0 }) as { active: number; fresh: number };
  const rr = (r.results?.[0] ?? { n: 0 }) as { n: number };
  return {
    queue_active: Number(qr.n ?? 0),
    orders_active: Number(or.active ?? 0),
    orders_new: Number(or.fresh ?? 0),
    reservations_pending: Number(rr.n ?? 0),
  };
}
