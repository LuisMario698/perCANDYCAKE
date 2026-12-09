// Descarga fotos únicas (CC0 / PDM / CC-BY) desde Openverse y Wikimedia Commons
// para los platillos sin foto propia, las optimiza con sharp (640x480 JPEG),
// actualiza data/menu.json, web/lib/dish-images.ts, regenera migrations/0002_seed_menu.sql
// y genera migrations/0003_item_images.sql para actualizar bases D1 ya creadas.
//
// Uso: node scripts/fetch-dish-photos.mjs [--force]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const sharp = require(join(root, "web/node_modules/sharp"));

const force = process.argv.includes("--force");
const UA = "CandyCakeMenuDemo/1.0 (https://candycake-demo.luismario698g.workers.dev)";

const NOISE_RE =
  /\b(menu|sign|storefront|exterior|interior|building|street|logo|poster|flyer|banner|map|flag|portrait|selfie|dog|cat|pet|car|truck|cartoon|illustration|drawing|sketch|clipart|icon|diagram|packaging|box\s+of|grocery|supermarket|aisle|receipt|bill|check)\b/i;

function slugify(s) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const qSql = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);

function scoreCandidate(c) {
  const w = Number(c.width || 0);
  const h = Number(c.height || 0);
  if (w < 480 || h < 320) return -1;
  const ratio = w / h;
  if (ratio < 0.72 || ratio > 2.15) return -1;
  const title = `${c.title || ""} ${c.url || ""}`;
  if (NOISE_RE.test(title)) return -1;
  if (/\.svg(\?|$)/i.test(c.url || "")) return -1;

  let score = 0;
  // Preferir proporción horizontal o cuadrada (1.0 - 1.6)
  if (ratio >= 1.0 && ratio <= 1.65) score += 30;
  else if (ratio >= 0.85 && ratio <= 1.85) score += 15;
  // Preferir buena resolución
  if (w >= 800 && h >= 550) score += 20;
  // Preferir licencias más permisivas
  if (c.license === "cc0" || c.license === "pdm") score += 12;
  // Preferir fuentes fotográficas limpias
  if (c.source === "flickr" || c.source === "stocksnap" || c.source === "rawpixel") score += 10;
  return score;
}

async function searchOpenverse(query) {
  const params = new URLSearchParams({
    q: query,
    category: "photograph",
    license: "cc0,pdm,by,by-sa",
    page_size: "20",
    mature: "false",
  });
  const url = `https://api.openverse.org/v1/images/?${params}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
    if (res.status === 429) {
      await sleep(2500 * (attempt + 1));
      continue;
    }
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? [])
      .map((r) => ({
        id: `ov:${r.id}`,
        title: r.title || "",
        url: r.url,
        thumb: r.thumbnail,
        width: r.width,
        height: r.height,
        license: r.license,
        source: r.source,
        creator: r.creator || "",
        landing: r.foreign_landing_url || r.url,
      }))
      .map((c) => ({ ...c, _score: scoreCandidate(c) }))
      .filter((c) => c._score >= 0)
      .sort((a, b) => b._score - a._score);
  }
  return [];
}

async function searchWikimedia(query) {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: "15",
    prop: "imageinfo",
    iiprop: "url|size|mime",
    iiurlwidth: "900",
    format: "json",
  });
  const url = `https://commons.wikimedia.org/w/api.php?${params}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data.query?.pages ?? {});
    return pages
      .map((p) => {
        const info = p.imageinfo?.[0];
        if (!info || !/^image\/(jpeg|png|webp)$/i.test(info.mime || "")) return null;
        return {
          id: `wm:${p.pageid}`,
          title: p.title || "",
          url: info.thumburl || info.url,
          thumb: info.thumburl || info.url,
          width: info.width,
          height: info.height,
          license: "wikimedia",
          source: "wikimedia",
          creator: "Wikimedia Commons",
          landing: info.descriptionurl || info.url,
        };
      })
      .filter(Boolean)
      .map((c) => ({ ...c, _score: scoreCandidate(c) }))
      .filter((c) => c._score >= 0)
      .sort((a, b) => b._score - a._score);
  } catch {
    return [];
  }
}

async function downloadImage(candidate) {
  const urls = [candidate.url, candidate.thumb].filter(Boolean);
  for (const u of urls) {
    try {
      const res = await fetch(u, {
        headers: { "User-Agent": UA, Accept: "image/*,*/*;q=0.8" },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const ct = res.headers.get("content-type") || "";
      if (!ct.startsWith("image/")) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 4000) continue;
      // Verifica que sharp pueda decodificarla
      const meta = await sharp(buf).metadata();
      if (!meta.width || !meta.height || meta.width < 320 || meta.height < 240) continue;
      return buf;
    } catch {
      // probar siguiente URL
    }
  }
  return null;
}

async function main() {
  const menuPath = join(root, "data/menu.json");
  const queriesPath = join(root, "data/photo-queries.json");
  const imgDir = join(root, "web/public/img");
  mkdirSync(imgDir, { recursive: true });

  const menu = JSON.parse(readFileSync(menuPath, "utf8"));
  const queries = JSON.parse(readFileSync(queriesPath, "utf8"));
  const creditsPath = join(root, "data/photo-credits.json");
  const credits = existsSync(creditsPath) ? JSON.parse(readFileSync(creditsPath, "utf8")) : {};

  const usedIds = new Set(Object.values(credits).map((c) => c.id).filter(Boolean));
  const ovCache = new Map();
  const wmCache = new Map();

  let downloaded = 0;
  let reused = 0;
  let realCount = 0;
  let failed = 0;

  for (const cat of menu.categories) {
    for (const item of cat.items) {
      const key = `${cat.slug}/${item.name_es}`;
      const spec = queries[key];

      if (spec?.real) {
        item.image = spec.real;
        realCount++;
        continue;
      }

      const fileName = `p-${slugify(cat.slug)}-${slugify(item.name_es)}.jpg`;
      const relPath = `/img/${fileName}`;
      const absPath = join(imgDir, fileName);

      if (!force && existsSync(absPath)) {
        item.image = relPath;
        reused++;
        continue;
      }

      const terms = spec?.q?.length ? [...spec.q] : [item.name_en || item.name_es];
      // Respaldo genérico por categoría si los términos específicos no encuentran nada
      terms.push(`${cat.name_en} dish food`);

      let saved = false;

      // 1. Intentar Openverse
      for (const term of terms) {
        let results = ovCache.get(term);
        if (!results) {
          results = await searchOpenverse(term);
          ovCache.set(term, results);
          await sleep(160);
        }
        for (const cand of results) {
          if (usedIds.has(cand.id)) continue;
          const buf = await downloadImage(cand);
          if (!buf) {
            usedIds.add(cand.id);
            continue;
          }
          await sharp(buf)
            .rotate()
            .resize(640, 480, { fit: "cover", position: "attention" })
            .modulate({ saturation: 1.06, brightness: 1.02 })
            .jpeg({ quality: 78, mozjpeg: true })
            .toFile(absPath);

          usedIds.add(cand.id);
          item.image = relPath;
          credits[relPath] = {
            item: key,
            id: cand.id,
            title: cand.title,
            creator: cand.creator,
            license: cand.license,
            source: cand.source,
            url: cand.landing,
          };
          downloaded++;
          saved = true;
          process.stdout.write(`[${downloaded + reused + realCount}/106] ${key} -> ${fileName} (${cand.source}/${cand.license})\n`);
          break;
        }
        if (saved) break;
      }

      // 2. Respaldo Wikimedia Commons
      if (!saved) {
        for (const term of terms) {
          let results = wmCache.get(term);
          if (!results) {
            results = await searchWikimedia(term);
            wmCache.set(term, results);
            await sleep(150);
          }
          for (const cand of results) {
            if (usedIds.has(cand.id)) continue;
            const buf = await downloadImage(cand);
            if (!buf) {
              usedIds.add(cand.id);
              continue;
            }
            await sharp(buf)
              .rotate()
              .resize(640, 480, { fit: "cover", position: "attention" })
              .modulate({ saturation: 1.06, brightness: 1.02 })
              .jpeg({ quality: 78, mozjpeg: true })
              .toFile(absPath);

            usedIds.add(cand.id);
            item.image = relPath;
            credits[relPath] = {
              item: key,
              id: cand.id,
              title: cand.title,
              creator: cand.creator,
              license: cand.license,
              source: cand.source,
              url: cand.landing,
            };
            downloaded++;
            saved = true;
            process.stdout.write(`[${downloaded + reused + realCount}/106] ${key} -> ${fileName} (wikimedia)\n`);
            break;
          }
          if (saved) break;
        }
      }

      if (!saved) {
        failed++;
        console.warn(`⚠️  Sin foto descargable para ${key}`);
      }
    }
  }

  writeFileSync(menuPath, JSON.stringify(menu, null, 2) + "\n");
  writeFileSync(creditsPath, JSON.stringify(credits, null, 2) + "\n");

  // Actualizar catálogo web/lib/dish-images.ts
  const allImages = new Set([
    "/img/cat-pasteles.jpg",
    "/img/g-arrachera-completa.jpg",
    "/img/g-cafe-olla.jpg",
    "/img/g-candy-lover.jpg",
    "/img/g-pan-elote.jpg",
    "/img/g-pan-frances-famoso.jpg",
    "/img/g-pizzas.jpg",
    "/img/g-waffle-mickey.jpg",
  ]);
  for (const cat of menu.categories) {
    for (const item of cat.items) {
      if (item.image) allImages.add(item.image);
    }
  }
  const sortedImages = [...allImages].sort();
  const dishImagesTs = `/** Catálogo de fotos disponibles en /public/img para los platillos del menú y el panel. */
export const DISH_IMAGES: string[] = ${JSON.stringify(sortedImages, null, 2)};

/** Respaldo visual por categoría cuando un platillo todavía no tiene foto asignada. */
export const CATEGORY_FALLBACK_IMAGE: Record<string, string> = {
  desayunos: "/img/g-arrachera-completa.jpg",
  omelettes: "/img/g-arrachera-completa.jpg",
  "hot-cakes": "/img/g-candy-lover.jpg",
  hamburguesas: "/img/g-arrachera-completa.jpg",
  lunch: "/img/g-arrachera-completa.jpg",
  pastas: "/img/g-pizzas.jpg",
  ensaladas: "/img/g-pan-elote.jpg",
  pizzas: "/img/g-pizzas.jpg",
  sandwiches: "/img/g-candy-lover.jpg",
  sweet: "/img/g-pan-frances-famoso.jpg",
  especiales: "/img/g-candy-lover.jpg",
  bebidas: "/img/g-cafe-olla.jpg",
  pasteles: "/img/cat-pasteles.jpg",
};

export function imageLabel(src: string): string {
  return src
    .replace(/^\\/img\\//, "")
    .replace(/^(g|p|cat)-/, "")
    .replace(/\\.(jpg|jpeg|webp|png)$/i, "")
    .replaceAll("-", " ");
}
`;
  writeFileSync(join(root, "web/lib/dish-images.ts"), dishImagesTs);

  // Regenerar 0002_seed_menu.sql
  execFileSync(process.execPath, [join(root, "scripts/build-menu-seed.mjs")], { stdio: "inherit" });

  // Generar migración 0003_item_images.sql para bases existentes (local y remota D1)
  const mig = ["-- Actualiza las fotos de los platillos existentes. Generado por scripts/fetch-dish-photos.mjs."];
  for (const cat of menu.categories) {
    for (const item of cat.items) {
      if (!item.image) continue;
      mig.push(
        `UPDATE items SET image = ${qSql(item.image)} WHERE name_es = ${qSql(item.name_es)} AND category_id = (SELECT id FROM categories WHERE slug = ${qSql(cat.slug)});`,
      );
    }
  }
  writeFileSync(join(root, "migrations/0003_item_images.sql"), mig.join("\n") + "\n");

  console.log(`\nResumen: ${realCount} reales, ${downloaded} descargadas, ${reused} reutilizadas, ${failed} fallidas.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
