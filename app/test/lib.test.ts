import { describe, expect, it } from "vitest";
import { localNow } from "../src/lib/time";
import { normalizePhone } from "../src/lib/phone";
import { dailyCode, estimateWait } from "../src/lib/queue-math";

describe("localNow (Sonora, UTC−7 fijo)", () => {
  it("cerca de medianoche UTC sigue en el día anterior", () => {
    const t = localNow(new Date("2026-12-06T06:30:00Z"));
    expect(t.day).toBe("2026-12-05");
    expect(t.hm).toBe("23:30");
    expect(t.dow).toBe(6);
  });
  it("a las 20:00 UTC son las 13:00 locales", () => {
    expect(localNow(new Date("2026-12-06T20:00:00Z")).hm).toBe("13:00");
  });
  it("cambia de día justo a las 07:00 UTC", () => {
    expect(localNow(new Date("2026-12-06T06:59:00Z")).day).toBe("2026-12-05");
    expect(localNow(new Date("2026-12-06T07:00:00Z")).day).toBe("2026-12-06");
    expect(localNow(new Date("2026-12-06T07:00:00Z")).dow).toBe(0);
  });
});

describe("normalizePhone", () => {
  it.each([
    "638 116 5691",
    "+52 1 638-116-5691",
    "(638)1165691",
    "6381165691",
    "526381165691",
    "+52 638 116 5691",
    "5216381165691",
  ])("normaliza %s", (input) => {
    expect(normalizePhone(input)).toBe("526381165691");
  });
  it.each(["12345", "", "abc6381165691", "16381165691", "4416381165691", "63811656912"])("rechaza %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
  it.each([
    ["+1 520 555 0199", "15205550199"],
    ["+1 (602) 555-0142", "16025550142"],
    ["+44 20 7946 0958", "442079460958"],
    ["+34 612 345 678", "34612345678"],
  ])("acepta el número extranjero %s con su lada", (input, out) => {
    expect(normalizePhone(input)).toBe(out);
  });
  it.each(["+1 555", "+1 520 555 01999", "+44 12", "+0 123 456 789", "+1234567890123456"])("rechaza el extranjero mal formado %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe("estimateWait", () => {
  it("nunca baja de 5 minutos y redondea a múltiplos de 5", () => {
    expect(estimateWait(0, 6)).toBe(5);
    expect(estimateWait(3, 6)).toBe(20);
    expect(estimateWait(10, 6)).toBe(60);
  });
});

describe("dailyCode", () => {
  it("rellena a 3 dígitos", () => {
    expect(dailyCode(14)).toBe("A-014");
    expect(dailyCode(1)).toBe("A-001");
    expect(dailyCode(1000)).toBe("A-1000");
  });
});
