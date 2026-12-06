import { describe, expect, it } from "vitest";
import { draftFromItem, queueActions, toItemPayload } from "@/lib/admin-form";
import type { AdminItem } from "@/lib/menu-types";

const item: AdminItem = {
  id: 7,
  category_id: 3,
  name_es: "Pan francés",
  name_en: "French toast",
  desc_es: "Con fruta",
  desc_en: "",
  price: 145,
  variants: [],
  badge: "favorito",
  avail_days: "sat,sun",
  avail_from: "08:00",
  avail_to: "13:00",
  image: "/img/g-pan-frances-famoso.jpg",
  sold_out: false,
  visible: true,
  sort: 1,
  updated_at: "",
};

describe("formulario de platillo", () => {
  it("un platillo guardado vuelve igual tras pasar por el formulario", () => {
    const r = toItemPayload(draftFromItem(item));
    expect(r).toEqual({
      ok: true,
      body: {
        category_id: 3,
        name_es: "Pan francés",
        name_en: "French toast",
        desc_es: "Con fruta",
        desc_en: "",
        price: 145,
        variants: [],
        badge: "favorito",
        avail_days: "sat,sun",
        avail_from: "08:00",
        avail_to: "13:00",
        image: "/img/g-pan-frances-famoso.jpg",
        visible: true,
        sold_out: false,
      },
    });
  });

  it("campos vacíos se mandan como null y los días van en orden de semana", () => {
    const d = { ...draftFromItem(undefined, 2), name_es: "Nuevo", price: "", days: ["sun", "fri"] };
    const r = toItemPayload(d);
    expect(r.ok && r.body).toMatchObject({ category_id: 2, price: null, badge: null, avail_days: "fri,sun", avail_from: null, image: null });
    expect(toItemPayload({ ...d, days: [] }).ok && (toItemPayload({ ...d, days: [] }) as { body: { avail_days: unknown } }).body.avail_days).toBeNull();
  });

  it("variantes con precio en texto se convierten a número", () => {
    const d = { ...draftFromItem(undefined, 1), name_es: "Pastel", variants: [{ label_es: "Chico", label_en: "Small", price: "320" }] };
    const r = toItemPayload(d);
    expect(r.ok && r.body.variants).toEqual([{ label_es: "Chico", label_en: "Small", price: 320 }]);
  });

  it("marca sin nombre, precio negativo o con letras, y variantes incompletas", () => {
    const d = { ...draftFromItem(undefined, 1), name_es: "  ", price: "-5", variants: [{ label_es: "", label_en: "", price: "10" }] };
    expect(toItemPayload(d)).toEqual({ ok: false, fields: ["name_es", "price", "variants"] });
    expect(toItemPayload({ ...d, name_es: "x", price: "12a", variants: [] })).toEqual({ ok: false, fields: ["price"] });
    expect(toItemPayload({ ...d, name_es: "x", price: "", variants: [{ label_es: "A", label_en: "", price: "" }] })).toEqual({
      ok: false,
      fields: ["variants"],
    });
  });
});

describe("acciones de la fila", () => {
  it("solo los lugares activos tienen botones", () => {
    expect(queueActions("waiting")).toEqual(["called", "seated", "no_show", "cancelled"]);
    expect(queueActions("called")).toEqual(["called", "seated", "no_show", "cancelled"]);
    for (const s of ["seated", "no_show", "cancelled", "expired"] as const) expect(queueActions(s)).toEqual([]);
  });
});
