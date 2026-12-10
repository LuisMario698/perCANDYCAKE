import { Hono } from "hono";
import type { Env } from "./env";
import { publicRoutes } from "./routes/public";
import { adminRoutes } from "./routes/admin";

const app = new Hono<{ Bindings: Env }>();

app.use("*", async (c, next) => {
  await next();
  const res = new Response(c.res.body, c.res);
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (c.req.path === "/sw.js" || c.req.path === "/sw-strategy.js") {
    res.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
  }
  c.res = res;
});

app.route("/api", publicRoutes);
app.route("/api/admin", adminRoutes);

app.notFound((c) =>
  c.req.path.startsWith("/api/") ? c.json({ error: "not_found" }, 404) : c.env.ASSETS.fetch(c.req.raw),
);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "server_error" }, 500);
});

export default app;
