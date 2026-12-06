import { Hono, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Env } from "../env";
import {
  SESSION_HOURS,
  checkCredentials,
  clearFailures,
  createSession,
  deleteSession,
  reserveAttempt,
  sessionUser,
  setPassword,
  userById,
} from "../db/auth";
import { verifyPassword } from "../lib/crypto";
import { adminData } from "./admin-data";

export type AdminEnv = { Bindings: Env; Variables: { userId: number; email: string } };
export const COOKIE = "cc_session";

export const adminRoutes = new Hono<AdminEnv>();

// Escrituras solo con JSON (junto con SameSite=Strict, defensa básica contra CSRF).
adminRoutes.use("*", async (c, next) => {
  if (c.req.method !== "GET" && c.req.method !== "HEAD") {
    const ct = c.req.header("content-type") ?? "";
    if (!ct.toLowerCase().startsWith("application/json")) return c.json({ error: "unsupported_media_type" }, 415);
  }
  await next();
});

export const requireAdmin: MiddlewareHandler<AdminEnv> = async (c, next) => {
  const user = await sessionUser(c.env.DB, getCookie(c, COOKIE) ?? "");
  if (!user) return c.json({ error: "unauthorized" }, 401);
  c.set("userId", user.id);
  c.set("email", user.email);
  await next();
};

async function body(c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown>> {
  try {
    const b = await c.req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

adminRoutes.post("/login", async (c) => {
  const ip = c.req.header("CF-Connecting-IP") ?? "local";
  // El intento se aparta antes de revisar la contraseña, así peticiones simultáneas no se saltan el límite.
  if ((await reserveAttempt(c.env.DB, ip)).locked) return c.json({ error: "locked" }, 429);
  const b = await body(c);
  const user = await checkCredentials(c.env.DB, str(b.email), str(b.password));
  if (!user) return c.json({ error: "bad_credentials" }, 401);
  await clearFailures(c.env.DB, ip);
  const token = await createSession(c.env.DB, user.id);
  setCookie(c, COOKIE, token, { httpOnly: true, secure: true, sameSite: "Strict", path: "/", maxAge: SESSION_HOURS * 3600 });
  return c.json({ email: user.email });
});

adminRoutes.use("*", async (c, next) => {
  if (c.req.path.endsWith("/login")) return next();
  return requireAdmin(c, next);
});

adminRoutes.post("/logout", async (c) => {
  await deleteSession(c.env.DB, getCookie(c, COOKIE) ?? "");
  deleteCookie(c, COOKIE, { httpOnly: true, secure: true, sameSite: "Strict", path: "/" });
  return c.json({ ok: true });
});

adminRoutes.get("/me", (c) => c.json({ email: c.get("email") }));

adminRoutes.post("/password", async (c) => {
  const b = await body(c);
  const next = str(b.next);
  if ([...next].length < 8) return c.json({ error: "invalid", fields: ["next"] }, 400);
  const user = await userById(c.env.DB, c.get("userId"));
  if (!user || !(await verifyPassword(str(b.current), { hash: user.pass_hash, salt: user.salt, iterations: user.iterations })))
    return c.json({ error: "bad_credentials" }, 401);
  await setPassword(c.env.DB, user.id, next, getCookie(c, COOKIE) ?? "");
  return c.json({ ok: true });
});

adminRoutes.route("/", adminData);
