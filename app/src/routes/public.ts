import { Hono } from "hono";
import type { Env } from "../env";
import { getSettings, publicConfig } from "../db/settings";
import { listPublicMenu } from "../db/menu";

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get("/config", async (c) => c.json(publicConfig(await getSettings(c.env.DB))));

publicRoutes.get("/menu", async (c) => c.json({ categories: await listPublicMenu(c.env.DB) }));
