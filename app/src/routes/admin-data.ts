import { Hono } from "hono";
import type { AdminEnv } from "./admin";
import { getSettings, publicConfig, putSettings } from "../db/settings";
import { STAFF_TARGETS, adminQueue, joinQueue, rolloverAndPurge, transition } from "../db/queue";
import {
  ORDER_STAFF_TARGETS,
  RES_STAFF_TARGETS,
  adminSummaryCounts,
  listAdminOrders,
  listAdminReservations,
  schedulePurgeOldOrdersAndReservations,
  transitionOrder,
  transitionReservation,
} from "../db/orders";
import { getAdminItem, listAdminMenu } from "../db/menu";
import { localNow } from "../lib/time";
import { slugify, validateCategory, validateItem, validateJoin, validateSettings, type ItemValue } from "../lib/validate";

export const adminData = new Hono<AdminEnv>();

async function body(req: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const b = await req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}
const idParam = (s: string) => (/^\d+$/.test(s) ? Number(s) : 0);
const bad = (fields: string[]) => ({ error: "invalid", fields });

// ── Fila ────────────────────────────────────────────────────────────────
adminData.get("/queue", async (c) => {
  const { day } = localNow();
  await rolloverAndPurge(c.env.DB, day);
  const s = await getSettings(c.env.DB);
  const cfg = publicConfig(s);
  return c.json({ open: cfg.queue_open, minutes_per_party: cfg.minutes_per_party, entries: await adminQueue(c.env.DB, day) });
});

adminData.post("/queue", async (c) => {
  const b = await body(c.req.raw);
  if (!b) return c.json({ error: "invalid_json" }, 400);
  await rolloverAndPurge(c.env.DB, localNow().day);
  const v = validateJoin(b, false);
  if (!v.ok) return c.json(bad(v.fields), 400);
  const r = await joinQueue(c.env.DB, { ...v.value, source: "staff" });
  if (!r.ok) return c.json({ error: "already_in_line", code: r.existingCode }, 409);
  return c.json({ id: r.id, code: r.code }, 201);
});

adminData.patch("/queue/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  const b = await body(c.req.raw);
  const to = typeof b?.status === "string" ? b.status : "";
  if (!STAFF_TARGETS.includes(to)) return c.json(bad(["status"]), 400);
  const row = id ? await transition(c.env.DB, id, to) : null;
  return row ? c.json(row) : c.json({ error: "not_found" }, 404);
});

// ── Resumen en vivo (insignias de navegación) ───────────────────────────
adminData.get("/summary", async (c) => {
  const { day } = localNow();
  return c.json(await adminSummaryCounts(c.env.DB, day));
});

function safeCtx(c: { executionCtx?: { waitUntil?: (p: Promise<unknown>) => void } }) {
  try {
    return c.executionCtx;
  } catch {
    return undefined;
  }
}

// ── Comandas / Pedidos ──────────────────────────────────────────────────
adminData.get("/orders", async (c) => {
  const { day } = localNow();
  schedulePurgeOldOrdersAndReservations(c.env.DB, day, safeCtx(c));
  return c.json({ orders: await listAdminOrders(c.env.DB, day) });
});

adminData.patch("/orders/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  const b = await body(c.req.raw);
  const to = typeof b?.status === "string" ? b.status : "";
  if (!(ORDER_STAFF_TARGETS as readonly string[]).includes(to)) return c.json(bad(["status"]), 400);
  const row = id ? await transitionOrder(c.env.DB, id, to) : null;
  return row ? c.json(row) : c.json({ error: "not_found" }, 404);
});

// ── Reservaciones ───────────────────────────────────────────────────────
adminData.get("/reservations", async (c) => {
  const { day } = localNow();
  schedulePurgeOldOrdersAndReservations(c.env.DB, day, safeCtx(c));
  return c.json({ reservations: await listAdminReservations(c.env.DB, day) });
});

adminData.patch("/reservations/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  const b = await body(c.req.raw);
  const to = typeof b?.status === "string" ? b.status : "";
  if (!(RES_STAFF_TARGETS as readonly string[]).includes(to)) return c.json(bad(["status"]), 400);
  const row = id ? await transitionReservation(c.env.DB, id, to) : null;
  return row ? c.json(row) : c.json({ error: "not_found" }, 404);
});

// ── Ajustes ─────────────────────────────────────────────────────────────
adminData.get("/settings", async (c) => c.json(publicConfig(await getSettings(c.env.DB))));

adminData.put("/settings", async (c) => {
  const b = await body(c.req.raw);
  if (!b) return c.json({ error: "invalid_json" }, 400);
  const v = validateSettings(b);
  if (!v.ok) return c.json(bad(v.fields), 400);
  await putSettings(c.env.DB, v.value);
  return c.json(publicConfig(await getSettings(c.env.DB)));
});

// ── Menú ────────────────────────────────────────────────────────────────
adminData.get("/menu", async (c) => c.json({ categories: await listAdminMenu(c.env.DB) }));

async function categoryExists(db: D1Database, id: number) {
  return !!(await db.prepare("SELECT 1 FROM categories WHERE id = ?").bind(id).first());
}

function itemBinds(v: ItemValue) {
  return [
    v.category_id, v.name_es, v.name_en, v.desc_es, v.desc_en, v.price, JSON.stringify(v.variants), v.badge,
    v.avail_days, v.avail_from, v.avail_to, v.image, v.visible ? 1 : 0, v.sold_out ? 1 : 0,
  ];
}

adminData.post("/items", async (c) => {
  const b = await body(c.req.raw);
  if (!b) return c.json({ error: "invalid_json" }, 400);
  const v = validateItem(b);
  if (!v.ok) return c.json(bad(v.fields), 400);
  if (!(await categoryExists(c.env.DB, v.value.category_id))) return c.json(bad(["category_id"]), 400);
  const row = await c.env.DB.prepare(
    `INSERT INTO items (category_id, name_es, name_en, desc_es, desc_en, price, variants, badge, avail_days, avail_from, avail_to, image, visible, sold_out, sort)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, (SELECT COALESCE(MAX(sort), 0) + 1 FROM items WHERE category_id = ?1))
     RETURNING id`,
  )
    .bind(...itemBinds(v.value))
    .first<{ id: number }>();
  return c.json(await getAdminItem(c.env.DB, row!.id), 201);
});

adminData.patch("/items/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  const current = id ? await getAdminItem(c.env.DB, id) : null;
  if (!current) return c.json({ error: "not_found" }, 404);
  const b = await body(c.req.raw);
  if (!b) return c.json({ error: "invalid_json" }, 400);
  const v = validateItem({ ...current, ...b });
  if (!v.ok) return c.json(bad(v.fields), 400);
  if (v.value.category_id !== current.category_id && !(await categoryExists(c.env.DB, v.value.category_id)))
    return c.json(bad(["category_id"]), 400);
  await c.env.DB.prepare(
    `UPDATE items SET category_id = ?1, name_es = ?2, name_en = ?3, desc_es = ?4, desc_en = ?5, price = ?6, variants = ?7, badge = ?8,
       avail_days = ?9, avail_from = ?10, avail_to = ?11, image = ?12, visible = ?13, sold_out = ?14,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ?15`,
  )
    .bind(...itemBinds(v.value), id)
    .run();
  return c.json(await getAdminItem(c.env.DB, id));
});

adminData.delete("/items/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  const r = await c.env.DB.prepare("DELETE FROM items WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0 ? c.json({ ok: true }) : c.json({ error: "not_found" }, 404);
});

adminData.post("/categories", async (c) => {
  const b = await body(c.req.raw);
  if (!b) return c.json({ error: "invalid_json" }, 400);
  const v = validateCategory(b);
  if (!v.ok) return c.json(bad(v.fields), 400);
  const base = slugify(typeof b.slug === "string" && b.slug ? b.slug : v.value.name_es);
  let slug = base;
  for (let n = 2; await c.env.DB.prepare("SELECT 1 FROM categories WHERE slug = ?").bind(slug).first(); n++) slug = `${base}-${n}`;
  // Las nuevas entran al final; el personal las acomoda con subir/bajar.
  const row = await c.env.DB.prepare(
    `INSERT INTO categories (slug, name_es, name_en, note_es, note_en, visible, sort)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, (SELECT COALESCE(MAX(sort), 0) + 1 FROM categories))
     RETURNING id, slug, sort`,
  )
    .bind(slug, v.value.name_es, v.value.name_en, v.value.note_es, v.value.note_en, v.value.visible ? 1 : 0)
    .first<{ id: number; slug: string; sort: number }>();
  return c.json({ id: row!.id, slug: row!.slug, ...v.value }, 201);
});

adminData.patch("/categories/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  const cur = await c.env.DB.prepare("SELECT * FROM categories WHERE id = ?")
    .bind(id)
    .first<{ name_es: string; name_en: string; note_es: string; note_en: string; visible: number }>();
  if (!cur) return c.json({ error: "not_found" }, 404);
  const b = await body(c.req.raw);
  if (!b) return c.json({ error: "invalid_json" }, 400);
  const v = validateCategory({ ...cur, visible: cur.visible === 1, ...b });
  if (!v.ok) return c.json(bad(v.fields), 400);
  await c.env.DB.prepare("UPDATE categories SET name_es = ?, name_en = ?, note_es = ?, note_en = ?, visible = ? WHERE id = ?")
    .bind(v.value.name_es, v.value.name_en, v.value.note_es, v.value.note_en, v.value.visible ? 1 : 0, id)
    .run();
  return c.json({ id, ...v.value });
});

adminData.post("/categories/:id/move", async (c) => {
  const id = idParam(c.req.param("id"));
  const b = await body(c.req.raw);
  const dir = b?.dir;
  if (dir !== "up" && dir !== "down") return c.json(bad(["dir"]), 400);
  const { results } = await c.env.DB.prepare("SELECT id FROM categories ORDER BY sort, id").all<{ id: number }>();
  const i = results.findIndex((r) => r.id === id);
  if (i < 0) return c.json({ error: "not_found" }, 404);
  const j = dir === "up" ? i - 1 : i + 1;
  if (j >= 0 && j < results.length) [results[i], results[j]] = [results[j], results[i]];
  const stmt = c.env.DB.prepare("UPDATE categories SET sort = ? WHERE id = ?");
  await c.env.DB.batch(results.map((r, k) => stmt.bind(k + 1, r.id)));
  return c.json({ ok: true });
});

adminData.delete("/categories/:id", async (c) => {
  const id = idParam(c.req.param("id"));
  if (await c.env.DB.prepare("SELECT 1 FROM items WHERE category_id = ? LIMIT 1").bind(id).first())
    return c.json({ error: "category_not_empty" }, 409);
  const r = await c.env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0 ? c.json({ ok: true }) : c.json({ error: "not_found" }, 404);
});
