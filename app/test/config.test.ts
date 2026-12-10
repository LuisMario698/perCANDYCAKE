import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("GET /api/config", () => {
  it("returns the public settings with noindex", async () => {
    const res = await exports.default.fetch("https://candycake.test/api/config");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const body = await res.json<Record<string, unknown>>();
    expect(body.whatsapp_number).toBe("526381165691");
    expect(body.queue_open).toBe(true);
    expect(body.minutes_per_party).toBe(6);
  });

  it("adds noindex to static pages too", async () => {
    const res = await exports.default.fetch("https://candycake.test/");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
  });
});
