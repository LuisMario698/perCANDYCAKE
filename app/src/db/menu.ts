export type Variant = { label_es: string; label_en: string; price: number };

export type PublicItem = {
  id: number;
  category_id: number;
  name_es: string;
  name_en: string;
  desc_es: string;
  desc_en: string;
  price: number | null;
  variants: Variant[];
  badge: string | null;
  avail_days: string | null;
  avail_from: string | null;
  avail_to: string | null;
  image: string | null;
  sold_out: boolean;
  sort: number;
  updated_at: string;
};

export type PublicCategory = {
  id: number;
  slug: string;
  name_es: string;
  name_en: string;
  note_es: string;
  note_en: string;
  items: PublicItem[];
};

type ItemRow = Omit<PublicItem, "variants" | "sold_out"> & { variants: string; sold_out: number };

export function parseVariants(raw: string | null): Variant[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export async function listPublicMenu(db: D1Database): Promise<PublicCategory[]> {
  const [cats, items] = await db.batch([
    db.prepare("SELECT id, slug, name_es, name_en, note_es, note_en FROM categories WHERE visible = 1 ORDER BY sort, id"),
    db.prepare(
      `SELECT id, category_id, name_es, name_en, desc_es, desc_en, price, variants, badge, avail_days, avail_from, avail_to,
              image, sold_out, sort, updated_at
       FROM items WHERE visible = 1 ORDER BY sort, id`,
    ),
  ]);
  const byCat = new Map<number, PublicCategory>();
  for (const c of cats.results as Omit<PublicCategory, "items">[]) byCat.set(c.id, { ...c, items: [] });
  for (const r of items.results as ItemRow[]) {
    byCat.get(r.category_id)?.items.push({ ...r, variants: parseVariants(r.variants), sold_out: r.sold_out === 1 });
  }
  return [...byCat.values()];
}

export type AdminItem = PublicItem & { visible: boolean };
export type AdminCategory = Omit<PublicCategory, "items"> & { visible: boolean; sort: number; items: AdminItem[] };

export async function listAdminMenu(db: D1Database): Promise<AdminCategory[]> {
  const [cats, items] = await db.batch([
    db.prepare("SELECT id, slug, name_es, name_en, note_es, note_en, sort, visible FROM categories ORDER BY sort, id"),
    db.prepare("SELECT * FROM items ORDER BY sort, id"),
  ]);
  const byCat = new Map<number, AdminCategory>();
  for (const c of cats.results as (Omit<AdminCategory, "items" | "visible"> & { visible: number })[])
    byCat.set(c.id, { ...c, visible: c.visible === 1, items: [] });
  for (const r of items.results as (ItemRow & { visible: number })[]) {
    byCat.get(r.category_id)?.items.push({ ...r, variants: parseVariants(r.variants), sold_out: r.sold_out === 1, visible: r.visible === 1 });
  }
  return [...byCat.values()];
}

export async function getAdminItem(db: D1Database, id: number): Promise<AdminItem | null> {
  const r = await db.prepare("SELECT * FROM items WHERE id = ?").bind(id).first<ItemRow & { visible: number }>();
  return r ? { ...r, variants: parseVariants(r.variants), sold_out: r.sold_out === 1, visible: r.visible === 1 } : null;
}
