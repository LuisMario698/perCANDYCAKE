import { randomToken, sha256Hex, verifyPassword, hashPassword } from "../lib/crypto";

export const SESSION_HOURS = 12;
const LOCK_MS = 10 * 60 * 1000;
const MAX_FAILS = 5;

type UserRow = { id: number; email: string; pass_hash: string; salt: string; iterations: number };

export async function isLocked(db: D1Database, ip: string, now = Date.now()): Promise<boolean> {
  const r = await db.prepare("SELECT count, window_start FROM login_attempts WHERE ip = ?").bind(ip).first<{ count: number; window_start: string }>();
  return !!r && r.count >= MAX_FAILS && now - Date.parse(r.window_start) < LOCK_MS;
}

/** Cuenta un fallo. Ventana de 10 min; al llegar al 5.º fallo, el bloqueo corre 10 min desde ese momento. */
export async function recordFailure(db: D1Database, ip: string, now = Date.now()): Promise<void> {
  const r = await db.prepare("SELECT count, window_start FROM login_attempts WHERE ip = ?").bind(ip).first<{ count: number; window_start: string }>();
  const nowIso = new Date(now).toISOString();
  if (!r || now - Date.parse(r.window_start) >= LOCK_MS) {
    await db.prepare("INSERT OR REPLACE INTO login_attempts (ip, count, window_start) VALUES (?, 1, ?)").bind(ip, nowIso).run();
    return;
  }
  const count = r.count + 1;
  await db
    .prepare("UPDATE login_attempts SET count = ?2, window_start = ?3 WHERE ip = ?1")
    .bind(ip, count, count >= MAX_FAILS ? nowIso : r.window_start)
    .run();
}

export async function clearFailures(db: D1Database, ip: string): Promise<void> {
  await db.prepare("DELETE FROM login_attempts WHERE ip = ?").bind(ip).run();
}

export async function checkCredentials(db: D1Database, email: string, password: string): Promise<UserRow | null> {
  const u = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email.trim().toLowerCase()).first<UserRow>();
  if (!u) {
    // Mismo costo de tiempo aunque el correo no exista.
    await hashPassword(password);
    return null;
  }
  return (await verifyPassword(password, { hash: u.pass_hash, salt: u.salt, iterations: u.iterations })) ? u : null;
}

export async function createSession(db: D1Database, userId: number, now = Date.now()): Promise<string> {
  const token = randomToken();
  const expires = new Date(now + SESSION_HOURS * 3600 * 1000).toISOString();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(new Date(now).toISOString()),
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256Hex(token), userId, expires),
  ]);
  return token;
}

export async function sessionUser(db: D1Database, token: string): Promise<{ id: number; email: string } | null> {
  if (!token) return null;
  return db
    .prepare("SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?")
    .bind(await sha256Hex(token), new Date().toISOString())
    .first<{ id: number; email: string }>();
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
}

export async function setPassword(db: D1Database, userId: number, password: string): Promise<void> {
  const h = await hashPassword(password);
  await db.prepare("UPDATE users SET pass_hash = ?, salt = ?, iterations = ? WHERE id = ?").bind(h.hash, h.salt, h.iterations, userId).run();
}

export async function userById(db: D1Database, id: number): Promise<UserRow | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
}
