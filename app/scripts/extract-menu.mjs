// Extrae el menú y los pasteles del HTML de candycakepco.com a JSON (solo español).
// Uso: node scripts/extract-menu.mjs > data/menu.es.json
import { readFileSync } from "node:fs";
import { parse } from "node-html-parser";

const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const num = (s) => {
  const m = clean(s).replace(/,/g, "").match(/\$\s*(\d+)/) ?? clean(s).match(/(\d+)/);
  return m ? Number(m[1]) : null;
};

const menu = parse(readFileSync(new URL("../data/source/menu.html", import.meta.url), "utf8"));
const sections = menu.querySelectorAll("section.menu-section").map((sec) => {
  const head = sec.querySelector(".menu-section-head");
  return {
    id: sec.getAttribute("id"),
    eyebrow: clean(head?.querySelector(".eyebrow")?.text),
    title: clean(head?.querySelector("h2")?.text),
    lead: clean(head?.querySelector("p")?.text),
    subheads: sec.querySelectorAll(".menu-section-head").slice(1).map((h) => clean(h.text)),
    items: sec.querySelectorAll(".menu-item").map((it) => {
      const priceEl = it.querySelector(".menu-item-price");
      const descEl = it.querySelector(".menu-item-desc");
      return {
        name: clean(it.querySelector(".menu-item-name")?.text),
        desc: clean(descEl?.text),
        extra: it
          .querySelectorAll(".menu-item-info > *")
          .filter((el) => !/menu-item-(name|desc|tag)|menu-subitems/.test(el.getAttribute("class") ?? ""))
          .map((el) => clean(el.text))
          .filter(Boolean),
        subitems: it.querySelectorAll(".menu-subitem").map((s) => ({
          name: clean(s.querySelector(".name")?.text),
          price: num(s.querySelector(".price")?.text),
        })),
        tags: it.querySelectorAll(".menu-item-tag").map((t) => clean(t.text)),
        price_raw: clean(priceEl?.text),
        price: priceEl ? num(priceEl.text) : null,
        from: /desde/i.test(priceEl?.text ?? ""),
      };
    }),
  };
});

const cakesDoc = parse(readFileSync(new URL("../data/source/pasteles.html", import.meta.url), "utf8"));
const cakes = cakesDoc.querySelectorAll("article.cake-card").map((c) => ({
  name: clean(c.querySelector("h3")?.text),
  desc: clean(c.querySelector(".cake-card-info p")?.text),
  sizes: c.querySelectorAll(".cake-price-tag").map((t) => ({
    size: clean(t.querySelector("span")?.text),
    price: num(t.text.replace(t.querySelector("span")?.text ?? "", "")),
  })),
}));

process.stdout.write(JSON.stringify({ sections, cakes }, null, 2));
