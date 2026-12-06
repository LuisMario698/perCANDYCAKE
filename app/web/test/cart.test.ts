import { describe, expect, it } from "vitest";
import { addLine, hasCake, setQty, total, type NewLine } from "@/lib/cart";
import { availabilityLabel, isAvailableNow } from "@/lib/availability";

const chilaquil: NewLine = {
  itemId: 2,
  categorySlug: "desayunos",
  name_es: "Chilaquiles",
  name_en: "Chilaquiles",
  variant_es: "Con huevo",
  variant_en: "With egg",
  price: 150,
  qty: 1,
};

describe("bolsa", () => {
  it("suma cantidad si coincide platillo, variante y nota", () => {
    const lines = addLine(addLine([], chilaquil), chilaquil);
    expect(lines).toHaveLength(1);
    expect(lines[0].qty).toBe(2);
  });

  it("con nota distinta son dos líneas, y el total cuadra", () => {
    const lines = addLine(addLine([], chilaquil), { ...chilaquil, note: "sin cebolla", qty: 2 });
    expect(lines).toHaveLength(2);
    expect(total(lines)).toBe(450);
  });

  it("cantidad 0 quita la línea y no muta la original", () => {
    const lines = addLine([], chilaquil);
    const after = setQty(lines, 0, 0);
    expect(after).toEqual([]);
    expect(lines).toHaveLength(1);
    expect(setQty(lines, 0, 3)[0].qty).toBe(3);
  });

  it("detecta pasteles", () => {
    expect(hasCake(addLine([], chilaquil))).toBe(false);
    const cake: NewLine = { itemId: 99, categorySlug: "pasteles", name_es: "Tres leches", name_en: "Tres leches", variant_es: "Mediano (10–15 personas)", price: 500, qty: 1 };
    expect(hasCake(addLine(addLine([], chilaquil), cake))).toBe(true);
  });
});

const burger = { avail_days: "sat,sun", avail_from: "13:00", avail_to: "21:00" };
const breakfast = { avail_days: null, avail_from: "08:00", avail_to: "13:00" };

describe("horarios", () => {
  it("etiqueta en español e inglés", () => {
    expect(availabilityLabel(burger, "es")).toBe("Disponible sáb y dom, 1–9 p.m.");
    expect(availabilityLabel(burger, "en")).toBe("Available Sat & Sun, 1–9 p.m.");
    expect(availabilityLabel(breakfast, "es")).toBe("Disponible 8 a.m.–1 p.m.");
    expect(availabilityLabel({ avail_days: null, avail_from: null, avail_to: null }, "es")).toBeNull();
    expect(availabilityLabel({ avail_days: "fri", avail_from: "13:30", avail_to: "21:00" }, "en")).toBe("Available Fri, 1:30–9 p.m.");
  });

  it("disponible ahora según día y hora de Sonora", () => {
    expect(isAvailableNow(burger, { day: "2026-12-08", hm: "14:00", dow: 2 })).toBe(false);
    expect(isAvailableNow(burger, { day: "2026-12-12", hm: "14:00", dow: 6 })).toBe(true);
    expect(isAvailableNow(burger, { day: "2026-12-12", hm: "21:00", dow: 6 })).toBe(false);
    expect(isAvailableNow(breakfast, { day: "2026-12-08", hm: "07:59", dow: 2 })).toBe(false);
    expect(isAvailableNow({ avail_days: null, avail_from: null, avail_to: null }, { day: "x", hm: "03:00", dow: 1 })).toBe(true);
  });
});
