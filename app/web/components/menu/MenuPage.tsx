"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, type Config } from "@/lib/api";
import { addLine, count, loadCart, saveCart, setQty, total, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { matches, orderable, type MenuCategory, type MenuItem } from "@/lib/menu-types";
import { isOrderClosed, ORDER_TOKEN_KEY, type PublicOrderState } from "@/lib/orders-ui";
import { localNow } from "@shared/time";
import { DishPhoto } from "../DishPhoto";
import {
  IconArrowRight,
  IconArrowUp,
  IconBag,
  IconCalendar,
  IconClock,
  IconClose,
  IconMapPin,
  IconReceipt,
  IconSearch,
  IconStore,
  IconUsers,
} from "../Icons";
import { useLang } from "../LangProvider";
import { GlassActionToast } from "../LiquidGlassFeedback";
import { PageHeader } from "../PageHeader";
import { Stepper } from "../Sheet";
import { BagSheet } from "./BagSheet";
import { ItemRow, rowPrice } from "./ItemRow";
import { ProductSheet, type ProductSelection } from "./ProductSheet";

function MenuSkeleton() {
  return (
    <div className="menu-skeleton" aria-hidden="true">
      <div className="skel-row">
        <div className="skel-card-feat shimmer" />
        <div className="skel-card-feat shimmer" />
        <div className="skel-card-feat shimmer" />
      </div>
      <div className="skel-heading shimmer" />
      <div className="skel-grid">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="skel-dish">
            <div className="skel-lines">
              <span className="skel-line w60 shimmer" />
              <span className="skel-line w90 shimmer" />
              <span className="skel-line w35 shimmer" />
            </div>
            <div className="skel-thumb shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MenuPage() {
  const { lang, t } = useLang();
  const [cats, setCats] = useState<MenuCategory[] | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string>("");
  const [selected, setSelected] = useState<ProductSelection | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [lines, setLinesState] = useState<CartLine[]>([]);
  const [bump, setBump] = useState(0);
  const [toast, setToast] = useState<{ title: string; subtitle?: string } | null>(null);
  const [showTop, setShowTop] = useState(false);
  const [isOpenNow, setIsOpenNow] = useState(true);
  const [activeOrder, setActiveOrder] = useState<{ token: string; code: string } | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const refreshActiveOrder = useCallback(() => {
    try {
      const tok = localStorage.getItem(ORDER_TOKEN_KEY);
      if (!tok) {
        setActiveOrder(null);
        return;
      }
      api
        .get<PublicOrderState>(`/api/orders/status?t=${encodeURIComponent(tok)}`)
        .then((s) => {
          if (!isOrderClosed(s.status)) setActiveOrder({ token: tok, code: s.code });
          else {
            localStorage.removeItem(ORDER_TOKEN_KEY);
            setActiveOrder(null);
          }
        })
        .catch((e) => {
          if (e instanceof ApiError && e.status === 404) {
            localStorage.removeItem(ORDER_TOKEN_KEY);
            setActiveOrder(null);
          }
        });
    } catch {}
  }, []);

  useEffect(() => {
    load();
    setLinesState(loadCart());
    refreshActiveOrder();
    const { hm } = localNow();
    setIsOpenNow(hm >= "07:30" && hm < "21:00");
  }, [load, refreshActiveOrder]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 560);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const setLines = useCallback((l: CartLine[]) => {
    setLinesState(l);
    saveCart(l);
  }, []);

  const qtyByItem = useMemo(() => {
    const map = new Map<number, number>();
    for (const l of lines) map.set(l.itemId, (map.get(l.itemId) ?? 0) + l.qty);
    return map;
  }, [lines]);

  const visible = useMemo(
    () => (cats ?? []).map((c) => ({ ...c, items: c.items.filter((i) => matches(i, query)) })).filter((c) => c.items.length),
    [cats, query],
  );

  const featured = useMemo(() => {
    if (!cats || query.trim()) return [];
    const list: { item: MenuItem; slug: string }[] = [];
    for (const c of cats) {
      for (const item of c.items) {
        if (!item.sold_out && orderable(item) && (item.badge === "signature" || item.badge === "favorito" || item.badge === "nuevo")) {
          list.push({ item, slug: c.slug });
        }
      }
    }
    const rank = (b: MenuItem["badge"]) => (b === "signature" ? 0 : b === "nuevo" ? 1 : 2);
    return list.sort((a, b) => rank(a.item.badge) - rank(b.item.badge)).slice(0, 8);
  }, [cats, query]);

  useEffect(() => {
    if (!visible.length) return;
    setActive((a) => a || visible[0].slug);
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.replace("cat-", ""));
      },
      { rootMargin: "-156px 0px -56% 0px" },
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
    if (chip && rail) rail.scrollTo({ left: chip.offsetLeft - rail.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  const showAddedToast = (title: string, subtitle?: string) => {
    setToast({ title, subtitle });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  };

  const openProduct = (item: MenuItem, categorySlug: string) => setSelected({ item, categorySlug, isCake: categorySlug === "pasteles" });

  const n = count(lines);
  const bagSubtotal = total(lines);

  return (
    <>
      <PageHeader current="menu" activeOrderOverride={activeOrder} />

      <section className="venue-landing" aria-label="Candy Cake">
        <div className="venue-landing-in">
          <div className="venue-visual glass-sheen-surface">
            <img
              src="/img/hero-establecimiento.jpg"
              alt={t("menu.venueAlt")}
              width={1280}
              height={720}
              fetchPriority="high"
              decoding="async"
              className="venue-photo"
            />
            <div className="venue-photo-scrim" aria-hidden="true" />

            <div className="venue-top-badges">
              <span className="venue-open-pill liquid-glass-pill">
                {isOpenNow && <span className="live-dot" aria-hidden="true" />}
                <span>{isOpenNow ? t("menu.openNow") : t("menu.hoursShort")}</span>
              </span>
            </div>

            <div className="venue-float-card liquid-glass-dark">
              <span className="venue-float-ico" aria-hidden="true">
                <IconStore size={17} />
              </span>
              <div className="venue-float-copy">
                <strong>{t("menu.venueCaption")}</strong>
                <span>
                  <IconMapPin size={12} />
                  {t("menu.locationTag")}
                </span>
              </div>
              <a href="#menu-catalog-bar" className="venue-explore-chip">
                <span>{t("menu.exploreMenu")}</span>
              </a>
            </div>
          </div>

          <div className="venue-content">
            <div className="editorial-intro">
              <p className="eyebrow">{t("menu.eyebrow")}</p>
              <h1 className="editorial-headline">{t("menu.headline")}</h1>
              <p className="venue-subline">{t("menu.subline")}</p>
              <p className="editorial-hours">
                <IconClock size={14} />
                <span>{config ? pick(config, "hours_text", lang) : t("menu.hoursShort")}</span>
              </p>
            </div>

            <nav className="service-cards" aria-label="Servicios rápidos">
              <Link href="/fila" className="service-card is-primary glass-sheen-hover">
                <span className="service-icon">
                  <IconUsers size={18} />
                  {config?.queue_open && <span className="live-dot" aria-hidden="true" />}
                </span>
                <span className="service-copy">
                  <strong>{t("menu.queueCta")}</strong>
                  <small>{t("menu.queueSub")}</small>
                </span>
                <IconArrowRight size={15} className="service-arrow" />
              </Link>

              <Link href="/reservar" className="service-card glass-sheen-hover">
                <span className="service-icon">
                  <IconCalendar size={18} />
                </span>
                <span className="service-copy">
                  <strong>{t("menu.reserveCta")}</strong>
                  <small>{t("menu.reserveSub")}</small>
                </span>
                <IconArrowRight size={15} className="service-arrow" />
              </Link>
            </nav>
          </div>
        </div>
      </section>

      <div id="menu-catalog-bar" className="menu-sticky liquid-glass-bar glass-bar-reveal">
        <div className="menu-sticky-in">
          <div className="search-wrap">
            <label className="search">
              <span className="sr-only">{t("menu.search")}</span>
              <IconSearch size={16} className="search-icon" />
              <input
                type="search"
                className="input"
                placeholder={t("menu.search")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                enterKeyHint="search"
              />
              {query && (
                <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label={t("menu.clearSearch")}>
                  <IconClose size={13} />
                </button>
              )}
            </label>
          </div>
          {visible.length > 0 && (
            <div className="chips" ref={navRef} role="navigation" aria-label={t("menu.categories")}>
              {visible.map((c) => (
                <a key={c.slug} href={`#cat-${c.slug}`} data-slug={c.slug} className="chip" aria-current={active === c.slug ? "true" : undefined}>
                  {pick(c, "name", lang)}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="menu-workspace">
        <main className="menu-catalog">
          {!cats && !failed && (
            <>
              <p className="sr-only">{t("common.loading")}</p>
              <MenuSkeleton />
            </>
          )}

          {failed && !cats && (
            <div className="load-error">
              <p>{t("menu.loadError")}</p>
              <button className="btn btn-primary" onClick={load}>
                {t("common.retry")}
              </button>
            </div>
          )}

          {featured.length > 0 && (
            <section className="featured-block" aria-labelledby="h-featured">
              <div className="featured-head">
                <div>
                  <h2 id="h-featured" className="h-featured">
                    {t("menu.featured")}
                  </h2>
                  <p className="featured-sub">{t("menu.featuredSub")}</p>
                </div>
              </div>
              <div className="featured-rail">
                {featured.map(({ item, slug }) => {
                  const name = pick(item, "name", lang);
                  const price = rowPrice(item, slug === "pasteles", t("menu.from"), t("menu.askPrice"));
                  const inBag = qtyByItem.get(item.id) ?? 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`feat-card${selected?.item.id === item.id ? " is-selected" : ""}`}
                      onClick={() => openProduct(item, slug)}
                      aria-haspopup="dialog"
                      aria-label={`${t("menu.add")}: ${name}, ${price}`}
                    >
                      <div className="feat-media">
                        <DishPhoto src={item.image} categorySlug={slug} className="feat-photo" />
                        {item.badge && <span className={`badge badge-${item.badge} feat-badge glass-chip`}>{t(`badge.${item.badge}`)}</span>}
                        {inBag > 0 && <span className="feat-qty-pill glass-chip-dark">{inBag}</span>}
                      </div>
                      <div className="feat-meta">
                        <span className="feat-name">{name}</span>
                        <span className="feat-price">{price}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {cats && !visible.length && (
            <div className="search-empty-card">
              <IconSearch size={24} />
              <p>{t("menu.searchEmpty")}</p>
              {query && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery("")}>
                  {t("menu.clearSearch")}
                </button>
              )}
            </div>
          )}

          {visible.map((c) => (
            <section key={c.slug} id={`cat-${c.slug}`} className="menu-section" aria-labelledby={`h-${c.slug}`}>
              <div className="section-head">
                <div className="section-title-row">
                  <h2 id={`h-${c.slug}`} className="h-section">
                    {pick(c, "name", lang)}
                  </h2>
                  <span className="section-count" aria-hidden="true">
                    {c.items.length}
                  </span>
                </div>
                {pick(c, "note", lang) && <p className="section-note">{pick(c, "note", lang)}</p>}
              </div>
              <ul className="items">
                {c.items.map((i) => (
                  <ItemRow
                    key={i.id}
                    item={i}
                    categorySlug={c.slug}
                    isCake={c.slug === "pasteles"}
                    inBag={qtyByItem.get(i.id) ?? 0}
                    active={selected?.item.id === i.id}
                    onOpen={() => openProduct(i, c.slug)}
                  />
                ))}
              </ul>
            </section>
          ))}

          {cats && (
            <footer className="menu-footer">
              <p>{t("menu.photoNote")}</p>
            </footer>
          )}
        </main>

        {/* Panel lateral fijo en PC (>= 1080px) para ver y editar el pedido sin abrir hoja */}
        <aside className="desktop-order-panel" aria-label={t("bag.title")}>
          <div className="dop-card glass-surface-card">
            <header className="dop-head">
              <div className="dop-title-row">
                <IconBag size={18} />
                <h2>{t("bag.title")}</h2>
                {n > 0 && <span className="dop-count">{n}</span>}
              </div>
              {lines.length > 0 && (
                <button type="button" className="dop-clear" onClick={() => setLines([])}>
                  {t("bag.clearAll")}
                </button>
              )}
            </header>

            {lines.length === 0 ? (
              <div className="dop-empty">
                <span className="dop-empty-ico" aria-hidden="true">
                  <IconBag size={24} />
                </span>
                <p className="dop-empty-title">{t("bag.empty")}</p>
                <p className="muted dop-empty-hint">{t("bag.emptyHint")}</p>
                {activeOrder && (
                  <Link href={`/pedido?t=${encodeURIComponent(activeOrder.token)}`} className="btn btn-ghost btn-sm btn-block">
                    <IconReceipt size={15} />
                    <span>
                      {t("menu.activeOrder")} · {activeOrder.code}
                    </span>
                  </Link>
                )}
              </div>
            ) : (
              <>
                <ul className="dop-lines">
                  {lines.map((l, idx) => (
                    <li key={`${l.itemId}-${l.variant_es}-${l.note}`} className="dop-line">
                      <div className="dop-line-info">
                        <span className="dop-line-name">{pick(l, "name", lang)}</span>
                        {l.variant_es && <small className="muted">{lang === "en" ? l.variant_en || l.variant_es : l.variant_es}</small>}
                        {l.note && <small className="bag-line-note">“{l.note}”</small>}
                        <span className="dop-line-price">{money(l.price * l.qty)}</span>
                      </div>
                      <Stepper value={l.qty} onChange={(q) => setLines(setQty(lines, idx, q))} labels={{ less: t("add.less"), more: t("add.more") }} />
                    </li>
                  ))}
                </ul>

                <div className="dop-foot">
                  <div className="dop-total">
                    <span>{t("bag.total")}</span>
                    <strong>{money(bagSubtotal)}</strong>
                  </div>
                  <button type="button" className="btn btn-primary btn-block btn-lg" onClick={() => setBagOpen(true)}>
                    <span>{t("bag.checkoutCta")}</span>
                    <IconArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {toast && <GlassActionToast title={toast.title} subtitle={toast.subtitle} aboveBag={n > 0} />}

      {showTop && (
        <button
          type="button"
          className={`back-top liquid-glass-pill${n > 0 ? " above-bag" : ""}`}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label={t("menu.backTop")}
        >
          <IconArrowUp size={18} />
        </button>
      )}

      {n > 0 && (
        <button type="button" className="bag-bar liquid-glass-dark" onClick={() => setBagOpen(true)} key={bump}>
          <span className="bag-bar-count" aria-hidden="true">
            {n}
          </span>
          <IconBag size={18} />
          <span>{t("bag.open")}</span>
          <span className="bag-bar-total">{money(bagSubtotal)}</span>
        </button>
      )}

      <ProductSheet
        selection={selected}
        onClose={() => setSelected(null)}
        onAdd={(line) => {
          setLines(addLine(lines, line));
          setSelected(null);
          setBump((b) => b + 1);
          showAddedToast(t("menu.addedToast"), pick(line, "name", lang));
        }}
      />

      <BagSheet
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        lines={lines}
        setLines={setLines}
        config={config}
        onOrderCreated={(order) => setActiveOrder(order)}
      />
    </>
  );
}
