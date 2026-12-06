import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { adminCookie, call, jsonInit } from "./helpers";

let cookie = "";
const get = (path: string) => call(path, { headers: { Cookie: cookie } });
const send = (method: string, path: string, body: unknown) => call(path, jsonInit(method, body, cookie));
const joinWeb = async (name: string, phone: string) =>
  (await (await call("/api/queue", jsonInit("POST", { name, phone, party_size: 2, lang: "en" }))).json()) as { code: string; token: string };
const idOf = async (code: string) =>
  (await env.DB.prepare("SELECT id FROM queue WHERE code = ? ORDER BY id DESC LIMIT 1").bind(code).first<{ id: number }>())!.id;
const publicStatus = async (t: string) => (await (await call(`/api/queue/status?t=${t}`)).json()) as Record<string, unknown>;

beforeAll(async () => {
  cookie = await adminCookie();
});
beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM queue"),
    env.DB.prepare("UPDATE settings SET value = '1' WHERE key = 'queue_open'"),
  ]);
});

describe("protección", () => {
  it.each([
    ["GET", "/api/admin/queue"],
    ["POST", "/api/admin/queue"],
    ["PATCH", "/api/admin/queue/1"],
    ["GET", "/api/admin/settings"],
    ["PUT", "/api/admin/settings"],
    ["GET", "/api/admin/menu"],
    ["POST", "/api/admin/items"],
    ["PATCH", "/api/admin/items/1"],
    ["DELETE", "/api/admin/items/1"],
    ["POST", "/api/admin/categories"],
    ["PATCH", "/api/admin/categories/1"],
    ["DELETE", "/api/admin/categories/1"],
  ])("%s %s sin cookie → 401", async (method, path) => {
    const res = await call(path, method === "GET" ? {} : jsonInit(method, {}));
    expect(res.status).toBe(401);
  });
});

describe("fila desde el panel", () => {
  it("lista los activos de hoy primero, con minutos esperando", async () => {
    await joinWeb("Ana", "6381110001");
    await joinWeb("Beto", "6381110002");
    const res = await get("/api/admin/queue");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { open: boolean; minutes_per_party: number; entries: Record<string, unknown>[] };
    expect(body.open).toBe(true);
    expect(body.minutes_per_party).toBe(6);
    expect(body.entries.map((e) => e.code)).toEqual(["A-001", "A-002"]);
    expect(body.entries[0]).toMatchObject({ name: "Ana", phone: "526381110001", lang: "en", status: "waiting", source: "web", waited_min: 0 });
    expect(body.entries[0]).not.toHaveProperty("token_hash");
  });

  it("llamar dos veces deja un solo called_at", async () => {
    await joinWeb("Ana", "6381110001");
    const id = await idOf("A-001");
    const r1 = await send("PATCH", `/api/admin/queue/${id}`, { status: "called" });
    expect(r1.status).toBe(200);
    const first = await env.DB.prepare("SELECT called_at FROM queue WHERE id = ?").bind(id).first<{ called_at: string }>();
    await new Promise((r) => setTimeout(r, 5));
    const r2 = await send("PATCH", `/api/admin/queue/${id}`, { status: "called" });
    expect(r2.status).toBe(200);
    expect(await r2.json()).toMatchObject({ status: "called" });
    const second = await env.DB.prepare("SELECT called_at FROM queue WHERE id = ?").bind(id).first<{ called_at: string }>();
    expect(second!.called_at).toBe(first!.called_at);
  });

  it("sentar a alguien ya sentado no cambia nada, y un cerrado no revive", async () => {
    await joinWeb("Ana", "6381110001");
    const id = await idOf("A-001");
    await send("PATCH", `/api/admin/queue/${id}`, { status: "seated" });
    const again = await send("PATCH", `/api/admin/queue/${id}`, { status: "seated" });
    expect(again.status).toBe(200);
    const revive = await send("PATCH", `/api/admin/queue/${id}`, { status: "called" });
    expect(revive.status).toBe(200);
    expect(await revive.json()).toMatchObject({ status: "seated" });
  });

  it("sentar al primero adelanta a los demás", async () => {
    await joinWeb("Ana", "6381110001");
    const b = await joinWeb("Beto", "6381110002");
    expect(await publicStatus(b.token)).toMatchObject({ ahead: 1 });
    await send("PATCH", `/api/admin/queue/${await idOf("A-001")}`, { status: "seated" });
    expect(await publicStatus(b.token)).toMatchObject({ ahead: 0, position: 1 });
  });

  it("rechaza estados desconocidos y responde 404 si no existe", async () => {
    await joinWeb("Ana", "6381110001");
    expect((await send("PATCH", `/api/admin/queue/${await idOf("A-001")}`, { status: "waiting" })).status).toBe(400);
    expect((await send("PATCH", "/api/admin/queue/99999", { status: "called" })).status).toBe(404);
  });

  it("alta manual sin teléfono, aunque la fila esté cerrada", async () => {
    await env.DB.prepare("UPDATE settings SET value = '0' WHERE key = 'queue_open'").run();
    const res = await send("POST", "/api/admin/queue", { name: "Mesa de Rosa", party_size: 4 });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ code: "A-001" });
    const row = await env.DB.prepare("SELECT source, phone FROM queue").first();
    expect(row).toEqual({ source: "staff", phone: "" });
  });
});

describe("ajustes", () => {
  it("normaliza el WhatsApp y valida minutos por grupo", async () => {
    const ok = await send("PUT", "/api/admin/settings", { whatsapp_number: "638 116 5691", minutes_per_party: 8, queue_open: false });
    expect(ok.status).toBe(200);
    const cfg = (await (await call("/api/config")).json()) as Record<string, unknown>;
    expect(cfg).toMatchObject({ whatsapp_number: "526381165691", minutes_per_party: 8, queue_open: false });
    const bad = await send("PUT", "/api/admin/settings", { whatsapp_number: "123", minutes_per_party: 0 });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { fields: string[] }).fields).toEqual(expect.arrayContaining(["whatsapp_number", "minutes_per_party"]));
    await send("PUT", "/api/admin/settings", { minutes_per_party: 6, queue_open: true });
  });
});

describe("menú desde el panel", () => {
  const firstItemId = async () =>
    (await env.DB.prepare("SELECT id FROM items WHERE name_es = 'Arrachera Sonora' ORDER BY id LIMIT 1").first<{ id: number }>())!.id;
  const publicItem = async (id: number) => {
    const m = (await (await call("/api/menu")).json()) as { categories: { items: { id: number; [k: string]: unknown }[] }[] };
    return m.categories.flatMap((c) => c.items).find((i) => i.id === id);
  };

  it("precio negativo → 400 con fields price", async () => {
    const res = await send("PATCH", `/api/admin/items/${await firstItemId()}`, { price: -5 });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid", fields: ["price"] });
  });

  it("marcar agotado se ve en /api/menu; ocultar lo quita", async () => {
    const id = await firstItemId();
    expect((await send("PATCH", `/api/admin/items/${id}`, { sold_out: true })).status).toBe(200);
    expect(await publicItem(id)).toMatchObject({ sold_out: true });
    await send("PATCH", `/api/admin/items/${id}`, { visible: false });
    expect(await publicItem(id)).toBeUndefined();
    const admin = (await (await get("/api/admin/menu")).json()) as { categories: { items: { id: number; visible: boolean }[] }[] };
    expect(admin.categories.flatMap((c) => c.items).find((i) => i.id === id)).toMatchObject({ visible: false });
    await send("PATCH", `/api/admin/items/${id}`, { visible: true, sold_out: false });
  });

  it("crear con precio vacío y sin variantes no rompe el menú, y se puede borrar", async () => {
    const cat = (await env.DB.prepare("SELECT id FROM categories WHERE slug = 'bebidas'").first<{ id: number }>())!.id;
    const res = await send("POST", "/api/admin/items", { category_id: cat, name_es: "Limonada", price: null, variants: [] });
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: number };
    expect(await publicItem(id)).toMatchObject({ name_es: "Limonada", price: null, variants: [] });
    expect((await send("DELETE", `/api/admin/items/${id}`, {})).status).toBe(200);
    expect(await publicItem(id)).toBeUndefined();
  });

  it("valida variantes, badge, días y horas", async () => {
    const res = await send("PATCH", `/api/admin/items/${await firstItemId()}`, {
      variants: [{ label_es: "", price: 10 }],
      badge: "raro",
      avail_days: "sat,lunes",
      avail_from: "25:00",
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { fields: string[] }).fields).toEqual(
      expect.arrayContaining(["variants", "badge", "avail_days", "avail_from"]),
    );
  });

  it("no deja borrar una categoría con platillos", async () => {
    const cat = (await env.DB.prepare("SELECT id FROM categories WHERE slug = 'pizzas'").first<{ id: number }>())!.id;
    const res = await send("DELETE", `/api/admin/categories/${cat}`, {});
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "category_not_empty" });
  });

  it("crea, renombra, mueve y borra una categoría vacía", async () => {
    const res = await send("POST", "/api/admin/categories", { name_es: "Temporada", name_en: "Seasonal" });
    expect(res.status).toBe(201);
    const { id, slug } = (await res.json()) as { id: number; slug: string };
    expect(slug).toBe("temporada");
    expect((await send("PATCH", `/api/admin/categories/${id}`, { name_es: "De temporada" })).status).toBe(200);
    expect((await send("POST", `/api/admin/categories/${id}/move`, { dir: "up" })).status).toBe(200);
    const menu = (await (await get("/api/admin/menu")).json()) as { categories: { id: number; slug: string; name_es: string }[] };
    const idx = menu.categories.findIndex((c) => c.id === id);
    expect(menu.categories[idx].name_es).toBe("De temporada");
    expect(menu.categories[idx + 1].slug).toBe("pasteles");
    expect((await send("DELETE", `/api/admin/categories/${id}`, {})).status).toBe(200);
  });
});
