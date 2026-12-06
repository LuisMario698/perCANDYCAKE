import { describe, expect, it } from "vitest";
import { matches, orderable, type MenuItem } from "@/lib/menu-types";

const item = (o: Partial<MenuItem>): MenuItem => ({
  id: 1, category_id: 1, name_es: "Café de olla", name_en: "Café de olla", desc_es: "Con canela y piloncillo", desc_en: "With cinnamon",
  price: null, variants: [], badge: null, avail_days: null, avail_from: null, avail_to: null, image: null, sold_out: false, ...o,
});

describe("búsqueda", () => {
  it("ignora acentos y mayúsculas, y busca en ambos idiomas", () => {
    expect(matches(item({}), "CAFE")).toBe(true);
    expect(matches(item({}), "olla canela")).toBe(true);
    expect(matches(item({}), "cinnamon")).toBe(true);
    expect(matches(item({}), "pizza")).toBe(false);
    expect(matches(item({ variants: [{ label_es: "Con camarón", label_en: "With shrimp", price: 1 }] }), "camaron")).toBe(true);
  });
  it("solo se pide lo que tiene precio y no está agotado", () => {
    expect(orderable(item({}))).toBe(false);
    expect(orderable(item({ price: 50 }))).toBe(true);
    expect(orderable(item({ price: 50, sold_out: true }))).toBe(false);
  });
});
