import { describe, expect, it } from "vitest";
import { rowPrice } from "@/components/menu/ItemRow";
import type { MenuItem } from "@/lib/menu-types";

const base: MenuItem = {
  id: 1, category_id: 13, name_es: "Pastel de temporada", name_en: "", desc_es: "", desc_en: "", price: 450, variants: [],
  badge: null, avail_days: null, avail_from: null, avail_to: null, image: null, sold_out: false,
};

describe("precio en la lista del menú", () => {
  it("un pastel con un solo precio y sin tamaños muestra su precio", () => {
    expect(rowPrice(base, true, "desde", "Precio en tienda")).toBe("$450");
  });
  it("un pastel sin precio ni tamaños dice 'Precio en tienda'", () => {
    expect(rowPrice({ ...base, price: null }, true, "desde", "Precio en tienda")).toBe("Precio en tienda");
  });
  it("un pastel con tamaños lista todos los precios", () => {
    const v = [{ label_es: "Chico", label_en: "Small", price: 320 }, { label_es: "Grande", label_en: "Large", price: 560 }];
    expect(rowPrice({ ...base, price: null, variants: v }, true, "desde", "x")).toBe("$320 · $560");
  });
  it("un platillo con variantes dice 'desde' el menor", () => {
    const v = [{ label_es: "A", label_en: "A", price: 90 }, { label_es: "B", label_en: "B", price: 70 }];
    expect(rowPrice({ ...base, variants: v }, false, "desde", "x")).toBe("desde $70");
  });
});
