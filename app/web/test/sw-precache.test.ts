import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

// Corre el sw.js real contra cachés falsas: así se prueba qué guarda en la primera visita.
const dir = path.join(import.meta.dirname, "../public");
const swSrc = readFileSync(path.join(dir, "sw.js"), "utf8");
const strategySrc = readFileSync(path.join(dir, "sw-strategy.js"), "utf8");

type Handler = (event: unknown) => void;
let stored: Record<string, Set<string>>;
let handlers: Record<string, Handler>;

function boot() {
  stored = {};
  handlers = {};
  const self: Record<string, unknown> = {
    location: { origin: "https://candycake.test" },
    addEventListener: (type: string, fn: Handler) => (handlers[type] = fn),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
  };
  const key = (u: string) => new URL(u, "https://candycake.test").pathname;
  const caches = {
    open: async (name: string) => {
      const set = (stored[name] ??= new Set());
      return { add: async (u: string) => void set.add(key(u)), put: async (u: string) => void set.add(key(u)) };
    },
    match: async (u: string) => (Object.values(stored).some((s) => s.has(key(u))) ? new Response("") : undefined),
    keys: async () => Object.keys(stored),
    delete: async () => true,
  };
  const importScripts = () => new Function("self", strategySrc)(self);
  new Function("self", "importScripts", "caches", swSrc)(self, importScripts, caches);
}

async function fire(type: string, data?: unknown) {
  const waits: Promise<unknown>[] = [];
  handlers[type]({ data, waitUntil: (p: Promise<unknown>) => waits.push(p) });
  await Promise.all(waits);
}
const all = () => Object.values(stored).flatMap((s) => [...s]);

beforeEach(boot);

describe("service worker: primera visita", () => {
  it("al instalarse guarda el menú y la configuración para abrirlos sin red", async () => {
    await fire("install");
    expect(all()).toEqual(expect.arrayContaining(["/", "/offline", "/api/menu", "/api/config"]));
  });

  it("al pedirlo la página, guarda los archivos que ya cargó antes de que el SW tomara control", async () => {
    await fire("message", {
      type: "warm",
      urls: [
        "https://candycake.test/_next/static/chunks/app-page.js",
        "https://candycake.test/_next/static/css/app.css",
        "https://candycake.test/img/g-pizzas.jpg",
        "https://candycake.test/api/queue/status?t=abc",
        "https://otro.test/_next/static/chunks/x.js",
      ],
    });
    const saved = all();
    expect(saved).toEqual(expect.arrayContaining(["/_next/static/chunks/app-page.js", "/_next/static/css/app.css", "/img/g-pizzas.jpg"]));
    expect(saved).not.toContain("/api/queue/status");
    expect(saved).toHaveLength(3);
  });
});
