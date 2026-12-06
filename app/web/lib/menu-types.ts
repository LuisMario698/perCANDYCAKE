export type Variant = { label_es: string; label_en: string; price: number };
export type MenuItem = {
  id: number;
  category_id: number;
  name_es: string;
  name_en: string;
  desc_es: string;
  desc_en: string;
  price: number | null;
  variants: Variant[];
  badge: "signature" | "favorito" | "nuevo" | "ninos" | "ligero" | null;
  avail_days: string | null;
  avail_from: string | null;
  avail_to: string | null;
  image: string | null;
  sold_out: boolean;
};
export type MenuCategory = { id: number; slug: string; name_es: string; name_en: string; note_es: string; note_en: string; items: MenuItem[] };

/** Un platillo se puede pedir si tiene precio o variantes con precio y no está agotado. */
export const orderable = (i: MenuItem) => !i.sold_out && (i.price !== null || i.variants.length > 0);

export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function matches(i: MenuItem, q: string): boolean {
  if (!q) return true;
  const hay = fold([i.name_es, i.name_en, i.desc_es, i.desc_en, ...i.variants.map((v) => v.label_es + " " + v.label_en)].join(" "));
  return fold(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

/** Lo que devuelve /api/admin/menu: incluye ocultos y el orden. */
export type AdminItem = MenuItem & { visible: boolean; sort: number; updated_at: string };
export type AdminCategory = Omit<MenuCategory, "items"> & { visible: boolean; sort: number; items: AdminItem[] };
