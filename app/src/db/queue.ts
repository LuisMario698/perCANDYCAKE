import { randomToken, sha256Hex } from "../lib/crypto";
import { estimateWait } from "../lib/queue-math";
import { localNow } from "../lib/time";

export type QueueStatus = "waiting" | "called" | "seated" | "cancelled" | "no_show" | "expired";
export const ACTIVE: QueueStatus[] = ["waiting", "called"];

export type QueueRow = {
  id: number;
  day: string;
  code: string;
  name: string;
  party_size: number;
  phone: string;
  lang: "es" | "en";
  status: QueueStatus;
  source: "web" | "staff";
  created_at: string;
  called_at: string | null;
  seated_at: string | null;
  closed_at: string | null;
};

export type StatusResult = {
  code: string;
  status: QueueStatus;
  position: number | null;
  ahead: number | null;
  wait_min: number | null;
};

/** Cierra lo que quedó abierto de días anteriores y anonimiza lo de hace más de 7 días. */
export async function rolloverAndPurge(db: D1Database, today: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await db.batch([
    db
      .prepare("UPDATE queue SET status = 'expired', closed_at = ?2 WHERE day < ?1 AND status IN ('waiting','called')")
      .bind(today, nowIso),
    db
      .prepare("UPDATE queue SET name = '—', phone = '' WHERE day < date(?1, '-7 days') AND (name != '—' OR phone != '')")
      .bind(today),
  ]);
}

export async function todaysActive(db: D1Database, day: string): Promise<QueueRow[]> {
  const { results } = await db
    .prepare("SELECT * FROM queue WHERE day = ? AND status IN ('waiting','called') ORDER BY created_at, id")
    .bind(day)
    .all<QueueRow>();
  return results;
}

export type JoinInput = { name: string; party_size: number; phone: string; lang: "es" | "en"; source: "web" | "staff" };
export type JoinResult = { ok: true; id: number; code: string; token: string } | { ok: false; existingCode: string };

/** Alta atómica: el código del día y la regla "un lugar activo por teléfono" se resuelven en una sola sentencia. */
export async function joinQueue(db: D1Database, input: JoinInput, now = new Date()): Promise<JoinResult> {
  const { day } = localNow(now);
  const token = randomToken();
  const row = await db
    .prepare(
      `INSERT INTO queue (day, code, token_hash, name, party_size, phone, lang, status, source, created_at)
       SELECT ?1, 'A-' || printf('%03d', (SELECT COUNT(*) FROM queue WHERE day = ?1) + 1), ?2, ?3, ?4, ?5, ?6, 'waiting', ?7, ?8
       WHERE ?5 = '' OR NOT EXISTS (
         SELECT 1 FROM queue WHERE day = ?1 AND phone = ?5 AND status IN ('waiting','called')
       )
       RETURNING id, code`,
    )
    .bind(day, await sha256Hex(token), input.name, input.party_size, input.phone, input.lang, input.source, now.toISOString())
    .first<{ id: number; code: string }>();
  if (row) return { ok: true, id: row.id, code: row.code, token };
  const existing = await db
    .prepare("SELECT code FROM queue WHERE day = ? AND phone = ? AND status IN ('waiting','called') ORDER BY id LIMIT 1")
    .bind(day, input.phone)
    .first<{ code: string }>();
  return { ok: false, existingCode: existing?.code ?? "" };
}

export async function positionOf(db: D1Database, row: Pick<QueueRow, "id" | "day" | "created_at">): Promise<number> {
  const r = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM queue
       WHERE day = ?1 AND status IN ('waiting','called') AND (created_at < ?2 OR (created_at = ?2 AND id <= ?3))`,
    )
    .bind(row.day, row.created_at, row.id)
    .first<{ n: number }>();
  return r?.n ?? 1;
}

export async function queueStatus(db: D1Database, token: string, minutesPerParty: number): Promise<StatusResult | null> {
  const row = await db
    .prepare("SELECT * FROM queue WHERE token_hash = ?")
    .bind(await sha256Hex(token))
    .first<QueueRow>();
  if (!row) return null;
  if (!ACTIVE.includes(row.status)) return { code: row.code, status: row.status, position: null, ahead: null, wait_min: null };
  const position = await positionOf(db, row);
  const ahead = position - 1;
  const wait_min = row.status === "called" ? 0 : estimateWait(ahead, minutesPerParty);
  return { code: row.code, status: row.status, position, ahead, wait_min };
}

export async function cancelByToken(db: D1Database, token: string): Promise<boolean> {
  const r = await db
    .prepare(
      "UPDATE queue SET status = 'cancelled', closed_at = ?2 WHERE token_hash = ?1 AND status IN ('waiting','called')",
    )
    .bind(await sha256Hex(token), new Date().toISOString())
    .run();
  return (r.meta.changes ?? 0) > 0;
}
