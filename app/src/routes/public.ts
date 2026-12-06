import { Hono } from "hono";
import type { Env } from "../env";
import { getSettings, publicConfig } from "../db/settings";

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get("/config", async (c) => c.json(publicConfig(await getSettings(c.env.DB))));
