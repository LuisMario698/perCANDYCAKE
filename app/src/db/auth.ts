import { randomToken, sha256Hex, verifyPassword, hashPassword } from "../lib/crypto";

export const SESSION_HOURS = 12;
const LOCK_MS = 10 * 60 * 1000;
const MAX_FAILS = 5;

type UserRow = { id: number; email: string; pass_hash: string; salt: string; iterations: number };

/**
 * Aparta un intento de inicio de sesión para esta IP en una sola sentencia (sin carreras entre peticiones
 * simultáneas) y dice si está bloqueada. Ventana de 10 min; el 5.º intento fija el inicio del bloqueo, y del
 * 6.º en adelante se rechaza sin revisar la contraseña hasta que pasen 10 min. Un acierto borra el contador.
 */
export async function reserveAttempt(db: D1Database, ip: string, now = Date.now()): Promise<{ locked: boolean }> {
  const nowIso = new Date(now).toISOString();
  const r = await db
    .prepare(
      `INSERT INTO login_attempts (ip, count, window_start) VALUES (?1, 1, ?2)
       ON CONFLICT(ip) DO UPDATE SET
         count = CASE WHEN (julianday(?2) - julianday(window_start)) * 86400000 >= ?3 THEN 1 ELSE count + 1 END,
         window_start = CASE
           WHEN (julianday(?2) - julianday(window_start)) * 86400000 >= ?3 THEN ?2
           WHEN count + 1 = ?4 THEN ?2
           ELSE window_start END
       RETURNING count`,
    )
    .bind(ip, nowIso, LOCK_MS, MAX_FAILS)
    .first<{ count: number }>();
  return { locked: (r?.count ?? 0) > MAX_FAILS };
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

/** Cambia la contraseña y cierra las demás sesiones del usuario (p. ej. una tablet perdida); conserva `keepToken`. */
export async function setPassword(db: D1Database, userId: number, password: string, keepToken = ""): Promise<void> {
  const h = await hashPassword(password);
  const keep = keepToken ? await sha256Hex(keepToken) : "";
  await db.batch([
    db.prepare("UPDATE users SET pass_hash = ?, salt = ?, iterations = ? WHERE id = ?").bind(h.hash, h.salt, h.iterations, userId),
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").bind(userId, keep),
  ]);
}

export async function userById(db: D1Database, id: number): Promise<UserRow | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
}
