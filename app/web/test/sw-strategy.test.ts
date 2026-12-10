import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type Strategy = (url: URL, method: string, mode?: string) => string;
const src = readFileSync(path.join(import.meta.dirname, "../public/sw-strategy.js"), "utf8");
const self: { strategyFor?: Strategy; location: { origin: string } } = { location: { origin: "https://candycake.test" } };
new Function("self", src)(self);
const s = (p: string, method = "GET", mode?: string) => self.strategyFor!(new URL(p, "https://candycake.test"), method, mode);

describe("strategyFor", () => {
  it("nunca guarda la fila, la sesión ni escrituras", () => {
    expect(s("/api/queue/status?t=abc")).toBe("network-only");
    expect(s("/api/admin/queue")).toBe("network-only");
    expect(s("/api/menu", "POST")).toBe("network-only");
    expect(s("/api/queue/open")).toBe("network-only");
  });
  it("menú y config: copia inmediata y actualización por detrás", () => {
    expect(s("/api/menu")).toBe("stale-while-revalidate");
    expect(s("/api/config")).toBe("stale-while-revalidate");
  });
  it("estáticos con hash e imágenes: caché primero", () => {
    expect(s("/_next/static/chunks/x.js")).toBe("cache-first");
    expect(s("/img/g-pizzas.jpg")).toBe("cache-first");
    expect(s("/icons/icon-192.png")).toBe("cache-first");
  });
  it("páginas: red primero", () => {
    expect(s("/reservar", "GET", "navigate")).toBe("network-first");
    expect(s("/admin", "GET", "navigate")).toBe("network-first");
  });
  it("otros orígenes no se tocan", () => {
    expect(self.strategyFor!(new URL("https://fonts.gstatic.com/x.woff2"), "GET")).toBe("ignore");
  });
});
