export type NewLine = {
  itemId: number;
  categorySlug: string;
  name_es: string;
  name_en: string;
  variant_es?: string;
  variant_en?: string;
  price: number;
  qty: number;
  note?: string;
};
export type CartLine = NewLine;

const KEY = "cc_cart";

export function loadCart(): CartLine[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((l) => l && typeof l.itemId === "number" && l.qty > 0) : [];
  } catch {
    return [];
  }
}

export function saveCart(lines: CartLine[]): void {
  localStorage.setItem(KEY, JSON.stringify(lines));
}

const same = (a: CartLine, b: NewLine) =>
  a.itemId === b.itemId && (a.variant_es ?? "") === (b.variant_es ?? "") && (a.note ?? "").trim() === (b.note ?? "").trim();

export function addLine(lines: CartLine[], line: NewLine): CartLine[] {
  const i = lines.findIndex((l) => same(l, line));
  if (i < 0) return [...lines, { ...line, note: line.note?.trim() || undefined }];
  return lines.map((l, k) => (k === i ? { ...l, qty: Math.min(99, l.qty + line.qty) } : l));
}

export function setQty(lines: CartLine[], index: number, qty: number): CartLine[] {
  if (qty <= 0) return lines.filter((_, k) => k !== index);
  return lines.map((l, k) => (k === index ? { ...l, qty: Math.min(99, qty) } : l));
}

export const total = (lines: CartLine[]) => lines.reduce((s, l) => s + l.price * l.qty, 0);
export const count = (lines: CartLine[]) => lines.reduce((s, l) => s + l.qty, 0);
export const hasCake = (lines: CartLine[]) => lines.some((l) => l.categorySlug === "pasteles");
