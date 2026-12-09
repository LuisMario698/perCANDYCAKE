"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, type Config } from "@/lib/api";
import { addLine, count, loadCart, saveCart, total, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { pick } from "@/lib/i18n";
import { matches, orderable, type MenuCategory, type MenuItem } from "@/lib/menu-types";
import { isOrderClosed, ORDER_TOKEN_KEY, type PublicOrderState } from "@/lib/orders-ui";
import { isClosed as isQueueClosed, TOKEN_KEY as QUEUE_TOKEN_KEY, type QueueState } from "@/lib/queue-ui";
import { DishPhoto } from "../DishPhoto";
import {
  IconArrowRight,
  IconArrowUp,
  IconBag,
  IconCalendar,
  IconClock,
  IconClose,
  IconReceipt,
  IconSearch,
  IconUsers,
} from "../Icons";
import { LangToggle, useLang } from "../LangProvider";
import { BagSheet } from "./BagSheet";
import { ItemRow, rowPrice } from "./ItemRow";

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
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [lines, setLinesState] = useState<CartLine[]>([]);
  const [bump, setBump] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);
  const [activeOrder, setActiveOrder] = useState<{ token: string; code: string } | null>(null);
  const [activeQueue, setActiveQueue] = useState<{ token: string; code: string } | null>(null);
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
      const qTok = localStorage.getItem(QUEUE_TOKEN_KEY);
      if (!qTok) setActiveQueue(null);
      else {
        api
          .get<QueueState>(`/api/queue/status?t=${encodeURIComponent(qTok)}`)
          .then((s) => {
            if (!isQueueClosed(s.status)) setActiveQueue({ token: qTok, code: s.code });
            else {
              localStorage.removeItem(QUEUE_TOKEN_KEY);
              setActiveQueue(null);
            }
          })
          .catch((e) => {
            if (e instanceof ApiError && e.status === 404) {
              localStorage.removeItem(QUEUE_TOKEN_KEY);
              setActiveQueue(null);
            }
          });
      }
    } catch { }
  }, []);

  useEffect(() => {
    load();
    setLinesState(loadCart());
    refreshActiveOrder();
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
      { rootMargin: "-148px 0px -58% 0px" },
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

  const showAddedToast = (label: string) => {
    setToast(label);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const focusAndExpandDish = (itemId: number) => {
    setExpandedId(itemId);
    requestAnimationFrame(() => {
      const el = document.getElementById(`dish-${itemId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const n = count(lines);

  return (
    <>
      <header className="editorial-header">
        <div className="editorial-header-in">
          <div className="editorial-top-bar">
            <img className="logo" src="/img/logo.png" alt="Candy Cake" width={800} height={143} />
            <div className="editorial-top-right">
              {activeQueue && (
                <Link href={`/fila/estado?t=${encodeURIComponent(activeQueue.token)}`} className="live-order-pill">
                  <span className="live-dot" aria-hidden="true" />
                  <IconUsers size={13} />
                  <span>
                    {t("menu.activeQueue")} · {activeQueue.code}
                  </span>
                </Link>
              )}
              {activeOrder && (
                <Link href={`/pedido?t=${encodeURIComponent(activeOrder.token)}`} className="live-order-pill">
                  <span className="live-dot" aria-hidden="true" />
                  <IconReceipt size={13} />
                  <span>
                    {t("menu.activeOrder")} · {activeOrder.code}
                  </span>
                </Link>
              )}
              <LangToggle className="lang-pill-light" />
            </div>
          </div>

          <div className="editorial-intro">
            <p className="eyebrow">{t("menu.eyebrow")}</p>
            <h1 className="editorial-headline">{t("menu.headline")}</h1>
            {config && (
              <p className="editorial-hours">
                <IconClock size={14} />
                <span>{pick(config, "hours_text", lang)}</span>
              </p>
            )}
          </div>

          <nav className="service-cards" aria-label="Servicios de Candy Cake">
            <Link href="/fila" className="service-card is-primary">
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

            <Link href="/reservar" className="service-card">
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
      </header>

      <div className="menu-sticky">
        <div className="search-wrap">
          <label className="search">
            <span className="sr-only">{t("menu.search")}</span>
            <IconSearch size={17} className="search-icon" />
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
                <IconClose size={14} />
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

      <main className="page menu-page">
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
                    className={`feat-card${expandedId === item.id ? " is-selected" : ""}`}
                    onClick={() => focusAndExpandDish(item.id)}
                    aria-label={`${t("menu.add")}: ${name}, ${price}`}
                  >
                    <div className="feat-media">
                      <DishPhoto src={item.image} categorySlug={slug} className="feat-photo" />
                      {item.badge && <span className={`badge badge-${item.badge} feat-badge`}>{t(`badge.${item.badge}`)}</span>}
                      {inBag > 0 && <span className="feat-qty-pill">{inBag}</span>}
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
                  expanded={expandedId === i.id}
                  onToggle={() => setExpandedId((cur) => (cur === i.id ? null : i.id))}
                  onAdd={(line) => {
                    setLines(addLine(lines, line));
                    setExpandedId(null);
                    setBump((b) => b + 1);
                    showAddedToast(`${t("menu.addedToast")} · ${pick(line, "name", lang)}`);
                  }}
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

      {toast && (
        <div className={`toast-pill${n > 0 ? " above-bag" : ""}`} role="status" aria-live="polite">
          <span className="toast-dot" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {showTop && (
        <button
          type="button"
          className={`back-top${n > 0 ? " above-bag" : ""}`}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label={t("menu.backTop")}
        >
          <IconArrowUp size={18} />
        </button>
      )}

      {n > 0 && (
        <button type="button" className="bag-bar" onClick={() => setBagOpen(true)} key={bump}>
          <span className="bag-bar-count" aria-hidden="true">
            {n}
          </span>
          <IconBag size={18} />
          <span>{t("bag.open")}</span>
          <span className="bag-bar-total">{money(total(lines))}</span>
        </button>
      )}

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
