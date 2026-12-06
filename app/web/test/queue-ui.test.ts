import { describe, expect, it } from "vitest";
import { isClosed, layersFor } from "@/lib/queue-ui";

describe("pastel de progreso", () => {
  it("se llena desde la base conforme avanzas", () => {
    expect(layersFor({ status: "waiting", ahead: 5 })).toBe(0);
    expect(layersFor({ status: "waiting", ahead: 3 })).toBe(0);
    expect(layersFor({ status: "waiting", ahead: 2 })).toBe(1);
    expect(layersFor({ status: "waiting", ahead: 1 })).toBe(2);
    expect(layersFor({ status: "waiting", ahead: 0 })).toBe(2);
    expect(layersFor({ status: "called", ahead: 0 })).toBe(3);
    expect(layersFor({ status: "seated", ahead: null })).toBe(3);
    expect(layersFor({ status: "cancelled", ahead: null })).toBe(0);
  });
  it("sabe cuándo dejar de consultar", () => {
    expect(isClosed("waiting")).toBe(false);
    expect(isClosed("called")).toBe(false);
    expect((["seated", "cancelled", "no_show", "expired"] as const).every(isClosed)).toBe(true);
  });
});
