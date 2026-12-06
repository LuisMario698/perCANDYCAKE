import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { localNow } from "../src/lib/time";
import { sha256Hex } from "../src/lib/crypto";

const call = (path: string, init?: RequestInit) => exports.default.fetch(`http://x${path}`, init);
const post = (path: string, body: unknown) =>
  call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const join = (name: string, phone: string, party_size = 2) => post("/api/queue", { name, phone, party_size, lang: "es" });
const status = async (t: string) => {
  const res = await call(`/api/queue/status?t=${encodeURIComponent(t)}`);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM queue"),
    env.DB.prepare("UPDATE settings SET value = '1' WHERE key = 'queue_open'"),
    env.DB.prepare("UPDATE settings SET value = '6' WHERE key = 'minutes_per_party'"),
  ]);
});

describe("API pública de la fila", () => {
  it("da códigos A-001..A-003 y la tercera espera detrás de dos grupos", async () => {
    const codes: string[] = [];
    let lastToken = "";
    for (const [i, phone] of ["6381110001", "6381110002", "6381110003"].entries()) {
      const res = await join(`Grupo ${i + 1}`, phone);
      expect(res.status).toBe(201);
      const body = (await res.json()) as { code: string; token: string };
      codes.push(body.code);
      lastToken = body.token;
    }
    expect(codes).toEqual(["A-001", "A-002", "A-003"]);
    const s = await status(lastToken);
    expect(s.status).toBe(200);
    expect(s.body).toMatchObject({ code: "A-003", status: "waiting", position: 3, ahead: 2, wait_min: 15 });
  });

  it("no deja a un mismo teléfono tomar dos lugares aunque lo escriba distinto", async () => {
    const first = await join("Ana", "638 116 5691");
    expect(first.status).toBe(201);
    const again = await join("Ana", "+526381165691");
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: "already_in_line", code: "A-001" });
  });

  it("rechaza altas con la fila cerrada", async () => {
    await env.DB.prepare("UPDATE settings SET value = '0' WHERE key = 'queue_open'").run();
    const res = await join("Ana", "6381165691");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "queue_closed" });
  });

  it("al cancelar, los de atrás avanzan un lugar", async () => {
    const a = (await (await join("A", "6381110001")).json()) as { token: string };
    await join("B", "6381110002");
    const c = (await (await join("C", "6381110003")).json()) as { token: string };
    const res = await post("/api/queue/cancel", { t: a.token });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect((await status(c.token)).body).toMatchObject({ position: 2, ahead: 1, wait_min: 10 });
    expect((await status(a.token)).body).toMatchObject({ status: "cancelled", position: null });
  });

  it("marca como expirado un lugar de ayer que quedó abierto", async () => {
    const yesterday = localNow(new Date(Date.now() - 24 * 3600 * 1000)).day;
    const token = "token-de-ayer";
    await env.DB.prepare(
      "INSERT INTO queue (day, code, token_hash, name, party_size, phone, status, created_at) VALUES (?, 'A-009', ?, 'Luis', 2, '526381110009', 'waiting', ?)",
    )
      .bind(yesterday, await sha256Hex(token), new Date(Date.now() - 24 * 3600 * 1000).toISOString())
      .run();
    expect((await status(token)).body).toMatchObject({ code: "A-009", status: "expired", position: null });
  });

  it("borra nombre y teléfono de lugares de hace más de 7 días", async () => {
    const old = localNow(new Date(Date.now() - 8 * 24 * 3600 * 1000)).day;
    await env.DB.prepare(
      "INSERT INTO queue (day, code, name, party_size, phone, status, created_at) VALUES (?, 'A-001', 'Viejo', 2, '526381110000', 'seated', '2026-01-01T00:00:00Z')",
    )
      .bind(old)
      .run();
    await join("Nuevo", "6381110001");
    const row = await env.DB.prepare("SELECT name, phone FROM queue WHERE day = ?").bind(old).first();
    expect(row).toEqual({ name: "—", phone: "" });
  });

  it("valida los campos y responde 400 con la lista", async () => {
    const res = await post("/api/queue", { name: "  ", phone: "123", party_size: 0, lang: "fr" });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; fields: string[] };
    expect(body.error).toBe("invalid");
    expect(body.fields).toEqual(expect.arrayContaining(["name", "phone", "party_size", "lang"]));
  });

  it("GET /api/queue/open dice al momento si la fila está abierta (la página no usa la config en caché)", async () => {
    const open = await call("/api/queue/open");
    expect(open.status).toBe(200);
    expect(await open.json()).toEqual({ open: true });
    await env.DB.prepare("UPDATE settings SET value = '0' WHERE key = 'queue_open'").run();
    expect(await (await call("/api/queue/open")).json()).toEqual({ open: false });
  });

  it("responde 404 con un token desconocido y 400 con JSON roto", async () => {
    expect((await status("no-existe")).status).toBe(404);
    const res = await call("/api/queue", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
    expect(res.status).toBe(400);
  });
});
