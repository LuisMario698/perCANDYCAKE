// Convierte data/menu.json en migrations/0002_seed_menu.sql.
// Uso: node scripts/build-menu-seed.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const menu = JSON.parse(readFileSync(join(root, "data/menu.json"), "utf8"));

const q = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);
const n = (v) => (v === null || v === undefined ? "NULL" : String(Math.trunc(Number(v))));

const lines = ["-- Generado por scripts/build-menu-seed.mjs desde data/menu.json. No editar a mano."];
menu.categories.forEach((c, ci) => {
  lines.push(
    `INSERT INTO categories (slug, name_es, name_en, note_es, note_en, sort) VALUES (${q(c.slug)}, ${q(c.name_es)}, ${q(c.name_en)}, ${q(c.note_es ?? "")}, ${q(c.note_en ?? "")}, ${ci + 1});`,
  );
  c.items.forEach((it, ii) => {
    const variants = JSON.stringify(
      (it.variants ?? []).map((v) => ({ label_es: v.label_es, label_en: v.label_en, price: Number(v.price) })),
    );
    lines.push(
      `INSERT INTO items (category_id, name_es, name_en, desc_es, desc_en, price, variants, badge, avail_days, avail_from, avail_to, image, sort) VALUES (` +
        `(SELECT id FROM categories WHERE slug = ${q(c.slug)}), ${q(it.name_es)}, ${q(it.name_en)}, ${q(it.desc_es ?? "")}, ${q(it.desc_en ?? "")}, ` +
        `${n(it.price)}, ${q(variants)}, ${q(it.badge)}, ${q(it.avail_days)}, ${q(it.avail_from)}, ${q(it.avail_to)}, ${q(it.image)}, ${ii + 1});`,
    );
  });
});

writeFileSync(join(root, "migrations/0002_seed_menu.sql"), lines.join("\n") + "\n");
const items = menu.categories.reduce((s, c) => s + c.items.length, 0);
console.log(`0002_seed_menu.sql: ${menu.categories.length} categorías, ${items} items`);
