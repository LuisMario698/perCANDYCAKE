"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type Config } from "@/lib/api";
import { addLine, count, loadCart, saveCart, total, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { matches, type MenuCategory, type MenuItem } from "@/lib/menu-types";
import { LangToggle, useLang } from "../LangProvider";
import { AddSheet } from "./AddSheet";
import { BagSheet } from "./BagSheet";
import { ItemRow } from "./ItemRow";

export function MenuPage() {
  const { lang, t } = useLang();
  const [cats, setCats] = useState<MenuCategory[] | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string>("");
  const [picked, setPicked] = useState<{ item: MenuItem; slug: string } | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [lines, setLinesState] = useState<CartLine[]>([]);
  const [bump, setBump] = useState(0);
  const navRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [m, c] = await Promise.all([api.get<{ categories: MenuCategory[] }>("/api/menu"), api.get<Config>("/api/config")]);
      setCats(m.categories);
      setConfig(c);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
    setLinesState(loadCart());
  }, [load]);

  const setLines = useCallback((l: CartLine[]) => {
    setLinesState(l);
    saveCart(l);
  }, []);

  const visible = useMemo(
    () => (cats ?? []).map((c) => ({ ...c, items: c.items.filter((i) => matches(i, query)) })).filter((c) => c.items.length),
    [cats, query],
  );

  // Resalta la categoría que se está leyendo.
  useEffect(() => {
    if (!visible.length) return;
    setActive((a) => a || visible[0].slug);
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.replace("cat-", ""));
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    visible.forEach((c) => {
      const el = document.getElementById(`cat-${c.slug}`);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    const chip = navRef.current?.querySelector<HTMLElement>(`[data-slug="${active}"]`);
    const rail = navRef.current;
    // Solo desplaza la fila de chips, nunca la página.
    if (chip && rail) rail.scrollTo({ left: chip.offsetLeft - rail.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  const n = count(lines);

  return (
    <>
      <header className="menu-header">
        <div className="menu-header-row">
          <img className="logo" src="/img/logo.png" alt="Candy Cake" width={800} height={143} />
          <LangToggle />
        </div>
        {config && <p className="hours">{pick(config, "hours_text", lang)}</p>}
        <nav className="quick-links" aria-label="Candy Cake">
          <Link href="/fila" className="btn btn-dark btn-sm">
            {t("menu.queueCta")}
          </Link>
          <Link href="/reservar" className="btn btn-ghost btn-sm">
            {t("menu.reserveCta")}
          </Link>
        </nav>
      </header>

      <div className="menu-sticky">
        <label className="search">
          <span className="sr-only">{t("menu.search")}</span>
          <input type="search" className="input" placeholder={t("menu.search")} value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="search" />
        </label>
        <div className="chips" ref={navRef} role="navigation" aria-label={t("menu.categories")}>
          {visible.map((c) => (
            <a key={c.slug} href={`#cat-${c.slug}`} data-slug={c.slug} className="chip" aria-current={active === c.slug ? "true" : undefined}>
              {pick(c, "name", lang)}
            </a>
          ))}
        </div>
      </div>

      <main className="page menu-page">
        {!cats && !failed && <p className="muted loading">{t("common.loading")}</p>}
        {failed && !cats && (
          <div className="load-error">
            <p>{t("menu.loadError")}</p>
            <button className="btn btn-primary" onClick={load}>
              {t("common.retry")}
            </button>
          </div>
        )}
        {cats && !visible.length && <p className="muted loading">{t("menu.searchEmpty")}</p>}
        {visible.map((c) => (
          <section key={c.slug} id={`cat-${c.slug}`} className="menu-section" aria-labelledby={`h-${c.slug}`}>
            <h2 id={`h-${c.slug}`} className="h-section">
              {pick(c, "name", lang)}
            </h2>
            {pick(c, "note", lang) && <p className="section-note">{pick(c, "note", lang)}</p>}
            <ul className="items">
              {c.items.map((i) => (
                <ItemRow key={i.id} item={i} isCake={c.slug === "pasteles"} onPick={(item) => setPicked({ item, slug: c.slug })} />
              ))}
            </ul>
          </section>
        ))}
      </main>

      {n > 0 && (
        <button type="button" className="bag-bar" onClick={() => setBagOpen(true)} key={bump}>
          <span className="bag-bar-count" aria-hidden="true">
            {n}
          </span>
          <span>{t("bag.open")}</span>
          <span className="bag-bar-total">{money(total(lines))}</span>
        </button>
      )}

      <AddSheet
        item={picked?.item ?? null}
        categorySlug={picked?.slug ?? ""}
        onClose={() => setPicked(null)}
        onAdd={(l) => {
          setLines(addLine(lines, l));
          setPicked(null);
          setBump((b) => b + 1);
        }}
      />
      <BagSheet open={bagOpen} onClose={() => setBagOpen(false)} lines={lines} setLines={setLines} config={config} />
    </>
  );
}
