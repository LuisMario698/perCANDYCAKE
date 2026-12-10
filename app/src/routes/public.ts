import { Hono } from "hono";
import type { Env } from "../env";
import { getSettings, publicConfig } from "../db/settings";
import { listPublicMenu } from "../db/menu";
import { cancelByToken, joinQueue, queueStatus, rolloverAndPurge } from "../db/queue";
import {
  cancelOrderByToken,
  createOrder,
  createReservation,
  orderStatusByToken,
  reservationStatusByToken,
  schedulePurgeOldOrdersAndReservations,
} from "../db/orders";
import { localNow } from "../lib/time";
import { validateJoin, validateOrderInput, validateReservationInput } from "../lib/validate";

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get("/config", async (c) => c.json(publicConfig(await getSettings(c.env.DB))));

publicRoutes.get("/menu", async (c) => c.json({ categories: await listPublicMenu(c.env.DB) }));

async function readJson(req: Request): Promise<unknown | undefined> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

publicRoutes.use("/queue/*", async (c, next) => {
  await rolloverAndPurge(c.env.DB, localNow().day);
  await next();
});

// Siempre por red (el service worker no guarda /api/queue/*): la página de la fila no debe fiarse de una config vieja.
publicRoutes.get("/queue/open", async (c) => {
  const settings = await getSettings(c.env.DB);
  return c.json({ open: settings.queue_open === "1" });
});

publicRoutes.post("/queue", async (c) => {
  const body = await readJson(c.req.raw);
  if (body === undefined) return c.json({ error: "invalid_json" }, 400);
  const settings = await getSettings(c.env.DB);
  if (settings.queue_open !== "1") return c.json({ error: "queue_closed" }, 409);
  const v = validateJoin(body, true);
  if (!v.ok) return c.json({ error: "invalid", fields: v.fields }, 400);
  const r = await joinQueue(c.env.DB, { ...v.value, source: "web" });
  if (!r.ok) return c.json({ error: "already_in_line", code: r.existingCode }, 409);
  return c.json({ code: r.code, token: r.token }, 201);
});

publicRoutes.get("/queue/status", async (c) => {
  const t = c.req.query("t") ?? "";
  if (!t) return c.json({ error: "not_found" }, 404);
  const settings = await getSettings(c.env.DB);
  const s = await queueStatus(c.env.DB, t, Number(settings.minutes_per_party ?? 6));
  return s ? c.json(s) : c.json({ error: "not_found" }, 404);
});

publicRoutes.post("/queue/cancel", async (c) => {
  const body = (await readJson(c.req.raw)) as { t?: unknown } | undefined;
  const t = typeof body?.t === "string" ? body.t : "";
  if (!t) return c.json({ error: "not_found" }, 404);
  if (await cancelByToken(c.env.DB, t)) return c.json({ ok: true });
  // Ya cerrado: responder igual (idempotente); token desconocido: 404.
  const exists = await queueStatus(c.env.DB, t, 6);
  return exists ? c.json({ ok: true }) : c.json({ error: "not_found" }, 404);
});

function safeCtx(c: { executionCtx?: { waitUntil?: (p: Promise<unknown>) => void } }) {
  try {
    return c.executionCtx;
  } catch {
    return undefined;
  }
}

// ── Pedidos (comandas directas) ─────────────────────────────────────────
publicRoutes.post("/orders", async (c) => {
  const body = await readJson(c.req.raw);
  if (body === undefined) return c.json({ error: "invalid_json" }, 400);
  const { day } = localNow();
  const v = validateOrderInput(body, day);
  if (!v.ok) return c.json({ error: "invalid", fields: v.fields }, 400);
  const r = await createOrder(c.env.DB, v.value);
  schedulePurgeOldOrdersAndReservations(c.env.DB, day, safeCtx(c));
  return c.json({ code: r.code, token: r.token, status: r.status, total: r.total }, 201);
});

publicRoutes.get("/orders/status", async (c) => {
  const t = c.req.query("t") ?? "";
  if (!t) return c.json({ error: "not_found" }, 404);
  const s = await orderStatusByToken(c.env.DB, t);
  return s ? c.json(s) : c.json({ error: "not_found" }, 404);
});

publicRoutes.post("/orders/cancel", async (c) => {
  const body = (await readJson(c.req.raw)) as { t?: unknown } | undefined;
  const t = typeof body?.t === "string" ? body.t : "";
  if (!t) return c.json({ error: "not_found" }, 404);
  const res = await cancelOrderByToken(c.env.DB, t);
  if (res === "not_found") return c.json({ error: "not_found" }, 404);
  if (res === "locked") return c.json({ error: "already_started" }, 409);
  return c.json({ ok: true });
});

// ── Reservaciones ───────────────────────────────────────────────────────
publicRoutes.post("/reservations", async (c) => {
  const body = await readJson(c.req.raw);
  if (body === undefined) return c.json({ error: "invalid_json" }, 400);
  const { day } = localNow();
  const v = validateReservationInput(body, day);
  if (!v.ok) return c.json({ error: "invalid", fields: v.fields }, 400);
  const r = await createReservation(c.env.DB, v.value);
  schedulePurgeOldOrdersAndReservations(c.env.DB, day, safeCtx(c));
  return c.json({ code: r.code, token: r.token, status: r.status }, 201);
});

publicRoutes.get("/reservations/status", async (c) => {
  const t = c.req.query("t") ?? "";
  if (!t) return c.json({ error: "not_found" }, 404);
  const s = await reservationStatusByToken(c.env.DB, t);
  return s ? c.json(s) : c.json({ error: "not_found" }, 404);
});
