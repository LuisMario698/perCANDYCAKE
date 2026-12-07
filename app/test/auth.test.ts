import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/crypto";

const EMAIL = "prueba@candy.com";
const PASS = "prueba-segura-1";

const call = (path: string, init: RequestInit = {}) => exports.default.fetch(`http://x${path}`, init);
const postJson = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  call(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7", ...headers },
    body: JSON.stringify(body),
  });
const login = (password = PASS, ip = "203.0.113.7") =>
  postJson("/api/admin/login", { email: EMAIL, password }, { "CF-Connecting-IP": ip });
const cookieOf = (res: Response) => (res.headers.get("Set-Cookie") ?? "").split(";")[0];

beforeEach(async () => {
  const h = await hashPassword(PASS);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions"),
    env.DB.prepare("DELETE FROM login_attempts"),
    env.DB.prepare("DELETE FROM users"),
    env.DB.prepare("INSERT INTO users (email, pass_hash, salt, iterations) VALUES (?, ?, ?, ?)").bind(EMAIL, h.hash, h.salt, h.iterations),
  ]);
});

describe("hash de contraseña", () => {
  it("usa PBKDF2 con 100000 iteraciones y verifica solo la contraseña correcta", async () => {
    const h = await hashPassword("abc12345");
    expect(h.iterations).toBe(100000);
    expect(await verifyPassword("abc12345", h)).toBe(true);
    expect(await verifyPassword("abc12346", h)).toBe(false);
  });

  it("coincide con el hash que genera scripts/seed-admin.mjs en Node", async () => {
    const h = await hashPassword("vector-de-prueba", new Uint8Array(16).fill(7));
    expect(h.hash).toBe("7f7def0889cd9ef4488b9632b7d96d840b944102c81ac2825efb0fcdc80a3f9d");
  });
});

describe("cambiar la contraseña con scripts/seed-admin.mjs", () => {
  it("funciona aunque haya una sesión abierta, la cierra y deja entrar con la nueva", async () => {
    // @ts-expect-error módulo .mjs sin tipos
    const { seedSql } = await import("../scripts/seed-sql.mjs");
    await env.DB.prepare("UPDATE users SET id = 1").run();
    const old = await login();
    expect(old.status).toBe(200);
    const h = await hashPassword("nueva-segura-2");
    await env.DB.exec(seedSql({ email: EMAIL, hash: h.hash, salt: h.salt, iterations: h.iterations }));
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first<{ n: number }>())?.n).toBe(1);
    expect((await call("/api/admin/me", { headers: { Cookie: cookieOf(old) } })).status).toBe(401);
    expect((await login("nueva-segura-2")).status).toBe(200);
  });
});

describe("sesión del panel", () => {
  it("el login correcto da una cookie segura y /me responde el correo", async () => {
    const res = await login();
    expect(res.status).toBe(200);
    const sc = res.headers.get("Set-Cookie") ?? "";
    expect(sc).toMatch(/^cc_session=/);
    expect(sc).toMatch(/HttpOnly/i);
    expect(sc).toMatch(/Secure/i);
    expect(sc).toMatch(/SameSite=Strict/i);
    expect(sc).toMatch(/Path=\//);
    const me = await call("/api/admin/me", { headers: { Cookie: cookieOf(res) } });
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual({ email: EMAIL });
  });

  it("sin cookie o con cookie inventada responde 401", async () => {
    expect((await call("/api/admin/me")).status).toBe(401);
    const res = await call("/api/admin/me", { headers: { Cookie: "cc_session=inventada" } });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("contraseña o correo equivocados dan 401 bad_credentials", async () => {
    const bad = await login("otra-cosa");
    expect(bad.status).toBe(401);
    expect(await bad.json()).toEqual({ error: "bad_credentials" });
    const noUser = await postJson("/api/admin/login", { email: "nadie@candy.com", password: PASS });
    expect(noUser.status).toBe(401);
  });

  it("tras 5 fallos desde la misma IP bloquea aunque la sexta sea correcta", async () => {
    for (let i = 0; i < 5; i++) expect((await login("mala")).status).toBe(401);
    const sixth = await login();
    expect(sixth.status).toBe(429);
    expect(await sixth.json()).toEqual({ error: "locked" });
    expect((await login(PASS, "198.51.100.9")).status).toBe(200);
  });

  it("intentos simultáneos no se saltan el bloqueo: solo 5 llegan a revisar la contraseña", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => login("mala")));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401).length).toBeLessThanOrEqual(5);
    expect(statuses.filter((s) => s === 429).length).toBeGreaterThanOrEqual(3);
    expect((await login()).status).toBe(429);
  });

  it("el bloqueo vence a los 10 minutos", async () => {
    for (let i = 0; i < 5; i++) await login("mala");
    const past = new Date(Date.now() - 11 * 60 * 1000).toISOString();
    await env.DB.prepare("UPDATE login_attempts SET window_start = ?").bind(past).run();
    expect((await login()).status).toBe(200);
  });

  it("logout invalida la sesión", async () => {
    const cookie = cookieOf(await login());
    const out = await postJson("/api/admin/logout", {}, { Cookie: cookie });
    expect(out.status).toBe(200);
    expect(out.headers.get("Set-Cookie") ?? "").toMatch(/Max-Age=0/);
    expect((await call("/api/admin/me", { headers: { Cookie: cookie } })).status).toBe(401);
  });

  it("una sesión vencida ya no sirve", async () => {
    const cookie = cookieOf(await login());
    await env.DB.prepare("UPDATE sessions SET expires_at = ?").bind(new Date(Date.now() - 1000).toISOString()).run();
    expect((await call("/api/admin/me", { headers: { Cookie: cookie } })).status).toBe(401);
  });

  it("cambio de contraseña: corta 400, actual equivocada 401, correcto 200 y la nueva sirve", async () => {
    const cookie = cookieOf(await login());
    expect((await postJson("/api/admin/password", { current: PASS, next: "corta" }, { Cookie: cookie })).status).toBe(400);
    expect((await postJson("/api/admin/password", { current: "mal", next: "nueva-clave-9" }, { Cookie: cookie })).status).toBe(401);
    expect((await postJson("/api/admin/password", { current: PASS, next: "nueva-clave-9" }, { Cookie: cookie })).status).toBe(200);
    expect((await login("nueva-clave-9")).status).toBe(200);
    expect((await login(PASS, "198.51.100.10")).status).toBe(401);
  });

  it("cambiar la contraseña cierra las otras sesiones (tablet perdida) y conserva la actual", async () => {
    const mine = cookieOf(await login());
    const lost = cookieOf(await login(PASS, "198.51.100.20"));
    expect((await postJson("/api/admin/password", { current: PASS, next: "nueva-clave-9" }, { Cookie: mine })).status).toBe(200);
    expect((await call("/api/admin/me", { headers: { Cookie: lost } })).status).toBe(401);
    expect((await call("/api/admin/me", { headers: { Cookie: mine } })).status).toBe(200);
  });

  it("las escrituras sin JSON responden 415", async () => {
    const cookie = cookieOf(await login());
    const res = await call("/api/admin/logout", { method: "POST", headers: { Cookie: cookie, "Content-Type": "text/plain" }, body: "x" });
    expect(res.status).toBe(415);
  });
});
