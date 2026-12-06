import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

type Variant = { label_es: string; label_en: string; price: number };
type Item = { id: number; name_es: string; price: number | null; variants: Variant[]; badge: string | null; sold_out: boolean; visible?: unknown };
type Category = { id: number; slug: string; items: Item[] };

async function getMenu(): Promise<{ status: number; body: { categories: Category[] } }> {
  const res = await exports.default.fetch("http://x/api/menu");
  return { status: res.status, body: (await res.json()) as { categories: Category[] } };
}

const find = (cats: Category[], slug: string, name: string) =>
  cats.find((c) => c.slug === slug)?.items.find((i) => i.name_es === name);

describe("GET /api/menu", () => {
  it("devuelve las categorías en orden con pasteles al final", async () => {
    const { status, body } = await getMenu();
    expect(status).toBe(200);
    const slugs = body.categories.map((c) => c.slug);
    expect(slugs[0]).toBe("desayunos");
    expect(slugs.at(-1)).toBe("pasteles");
    expect(slugs).toHaveLength(13);
  });

  it("trae Arrachera Sonora de desayunos a 355 con badge signature", async () => {
    const { body } = await getMenu();
    const item = find(body.categories, "desayunos", "Arrachera Sonora");
    expect(item?.price).toBe(355);
    expect(item?.badge).toBe("signature");
    expect(item?.sold_out).toBe(false);
    expect(item).not.toHaveProperty("visible");
  });

  it("trae Chilaquiles con 8 variantes y la de camarón a 275", async () => {
    const { body } = await getMenu();
    const item = find(body.categories, "desayunos", "Chilaquiles");
    expect(item?.variants).toHaveLength(8);
    expect(item?.variants.find((v) => /camar/i.test(v.label_es))?.price).toBe(275);
  });

  it("trae el pastel de Zanahoria con variantes 550 y 750", async () => {
    const { body } = await getMenu();
    const item = find(body.categories, "pasteles", "Zanahoria");
    expect(item?.variants.map((v) => v.price)).toEqual([550, 750]);
  });

  it("oculta un item marcado como no visible", async () => {
    await env.DB.prepare("UPDATE items SET visible = 0 WHERE name_es = 'Chilaquiles'").run();
    const { body } = await getMenu();
    expect(find(body.categories, "desayunos", "Chilaquiles")).toBeUndefined();
  });

  it("entrega precio null y variantes vacías tal cual", async () => {
    const cat = await env.DB.prepare("SELECT id FROM categories WHERE slug = 'bebidas'").first<{ id: number }>();
    await env.DB.prepare("INSERT INTO items (category_id, name_es, price, variants, sort) VALUES (?, 'Agua de prueba', NULL, '[]', 999)")
      .bind(cat!.id)
      .run();
    const { body } = await getMenu();
    const item = find(body.categories, "bebidas", "Agua de prueba");
    expect(item?.price).toBeNull();
    expect(item?.variants).toEqual([]);
  });
});
