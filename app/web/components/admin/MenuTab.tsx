"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { draftFromItem, type ItemBody } from "@/lib/admin-form";
import { money } from "@/lib/format";
import { fold, type AdminCategory, type AdminItem } from "@/lib/menu-types";
import { DishPhoto } from "../DishPhoto";
import { describe, Field } from "../Field";
import { IconArrowUp, IconChevron, IconClose, IconPlus, IconSearch } from "../Icons";
import { Sheet } from "../Sheet";
import { MenuTabSkeleton, Spinner } from "../Skeleton";
import type { Guard } from "./AdminApp";
import { ItemForm, type SaveResult } from "./ItemForm";

type Editing = { kind: "item"; item?: AdminItem; categoryId: number } | { kind: "category"; category?: AdminCategory } | null;
type Filter = "all" | "soldout" | "hidden";

const priceText = (i: AdminItem) =>
  i.price !== null ? money(i.price) : i.variants.length ? `${money(Math.min(...i.variants.map((v) => v.price)))} +` : "Sin precio";

/** Traduce un error del API a lo que la forma sabe mostrar. */
function toResult(e: unknown): SaveResult {
  if (e instanceof ApiError && e.body.error === "invalid") return { fields: (e.body.fields as string[]) ?? [] };
  if (e instanceof ApiError && e.offline) return { error: "Sin conexión: no se guardó. Intenta cuando vuelva la red." };
  return { error: "No se pudo guardar. Intenta de nuevo." };
}

export function MenuTab({ guard, offline }: { guard: Guard; offline: boolean }) {
  const [cats, setCats] = useState<AdminCategory[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Editing>(null);
  const [notice, setNotice] = useState<{ catId: number; text: string } | null>(null);
  const [confirmCat, setConfirmCat] = useState<number | null>(null);
  // Acordeón: las categorías inician cerradas y solo se muestra la que el personal abre.
  const [openId, setOpenId] = useState<number | null>(null);

  const toggleCat = (id: number) => {
    setConfirmCat(null);
    setNotice(null);
    setOpenId((cur) => (cur === id ? null : id));
    requestAnimationFrame(() => document.getElementById(`admin-cat-${id}`)?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
  };

  const load = useCallback(async () => {
    try {
      setCats((await guard(api.get<{ categories: AdminCategory[] }>("/api/admin/menu"))).categories);
    } catch {}
  }, [guard]);
  useEffect(() => {
    load();
  }, [load]);

  const close = useCallback(() => setEditing(null), []);

  const toggle = async (item: AdminItem, key: "visible" | "sold_out") => {
    setNotice(null);
    const flip = (v: boolean) =>
      setCats((cs) => cs!.map((c) => ({ ...c, items: c.items.map((i) => (i.id === item.id ? { ...i, [key]: v } : i)) })));
    flip(!item[key]);
    try {
      await guard(api.patch(`/api/admin/items/${item.id}`, { [key]: !item[key] }));
    } catch {
      flip(item[key]);
      setNotice({ catId: item.category_id, text: `No se guardó el cambio de “${item.name_es}”.` });
    }
  };

  const saveItem = async (body: ItemBody, id?: number): Promise<SaveResult> => {
    try {
      if (id) await guard(api.patch(`/api/admin/items/${id}`, body));
      else await guard(api.post("/api/admin/items", body));
      await load();
      close();
    } catch (e) {
      return toResult(e);
    }
  };

  const deleteItem = async (id: number): Promise<SaveResult> => {
    try {
      await guard(api.del(`/api/admin/items/${id}`));
      await load();
      close();
    } catch (e) {
      return toResult(e);
    }
  };

  const moveCat = async (id: number, dir: "up" | "down") => {
    setNotice(null);
    try {
      await guard(api.post(`/api/admin/categories/${id}/move`, { dir }));
      await load();
    } catch {
      setNotice({ catId: id, text: "No se pudo mover la categoría." });
    }
  };

  const deleteCat = async (c: AdminCategory) => {
    setConfirmCat(null);
    setNotice(null);
    try {
      await guard(api.del(`/api/admin/categories/${c.id}`));
      await load();
    } catch (e) {
      setNotice({
        catId: c.id,
        text:
          e instanceof ApiError && e.body.error === "category_not_empty"
            ? `“${c.name_es}” todavía tiene platillos. Muévelos a otra categoría o elimínalos primero.`
            : "No se pudo eliminar la categoría.",
      });
    }
  };

  const stats = useMemo(() => {
    const all = (cats ?? []).flatMap((c) => c.items);
    return {
      total: all.length,
      soldOut: all.filter((i) => i.sold_out).length,
      hidden: all.filter((i) => !i.visible).length,
    };
  }, [cats]);

  if (!cats) return <MenuTabSkeleton />;
  const query = fold(q.trim());
  const shown = cats.map((c) => ({
    ...c,
    items: c.items.filter((i) => {
      if (filter === "soldout" && !i.sold_out) return false;
      if (filter === "hidden" && i.visible) return false;
      return query ? fold(`${i.name_es} ${i.name_en}`).includes(query) : true;
    }),
  }));
  const filtering = Boolean(query || filter !== "all");

  return (
    <section className="admin-section" aria-labelledby="menu-title">
      <div className="admin-head-row">
        <h1 id="menu-title" className="admin-title">
          Menú <span className="admin-count">{stats.total}</span>
        </h1>
        <button type="button" className="btn btn-dark" disabled={offline} onClick={() => setEditing({ kind: "category" })}>
          <IconPlus size={17} />
          <span>Agregar categoría</span>
        </button>
      </div>

      <div className="sticky-bar">
        <div className="admin-controls-card admin-menu-controls">
          <label className="search admin-search-box">
            <span className="sr-only">Buscar platillo</span>
            <IconSearch size={17} className="search-icon" />
            <input className="input" type="search" placeholder="Buscar platillo…" aria-label="Buscar platillo" value={q} onChange={(e) => setQ(e.target.value)} />
            {q && (
              <button type="button" className="search-clear" onClick={() => setQ("")} aria-label="Limpiar búsqueda">
                <IconClose size={14} />
              </button>
            )}
          </label>

          <div className="filter-pills" role="group" aria-label="Filtrar platillos">
            <button type="button" className={`filter-pill${filter === "all" ? " is-active" : ""}`} onClick={() => setFilter("all")}>
              Todos ({stats.total})
            </button>
            <button type="button" className={`filter-pill${filter === "soldout" ? " is-active" : ""}`} onClick={() => setFilter("soldout")}>
              Agotados ({stats.soldOut})
            </button>
            <button type="button" className={`filter-pill${filter === "hidden" ? " is-active" : ""}`} onClick={() => setFilter("hidden")}>
              Ocultos ({stats.hidden})
            </button>
          </div>
        </div>
      </div>

      {shown.map((c, ci) => {
        if (filtering && c.items.length === 0) return null;
        // Al buscar o filtrar se abren las categorías con resultados; sin filtro solo la elegida.
        const expanded = filtering || openId === c.id;
        return (
          <section key={c.id} id={`admin-cat-${c.id}`} className={`admin-cat${expanded ? " is-open" : ""}`} aria-labelledby={`cat-${c.id}`}>
            <header className="admin-cat-head">
              <h2 id={`cat-${c.id}`} className="admin-cat-h">
                <button
                  type="button"
                  className="admin-cat-toggle"
                  aria-expanded={expanded}
                  aria-controls={`cat-panel-${c.id}`}
                  onClick={() => !filtering && toggleCat(c.id)}
                >
                  <span className="admin-cat-chevron" aria-hidden="true">
                    <IconChevron size={16} />
                  </span>
                  <span className="admin-cat-name">{c.name_es}</span>
                  <span className="section-count">{c.items.length}</span>
                  {!c.visible && <span className="status-chip is-cancelled">Oculta</span>}
                </button>
              </h2>
            </header>

            {expanded && (
              <div id={`cat-panel-${c.id}`} className="admin-cat-panel">
                <div className="admin-cat-tools row-gap">
                  <button type="button" className="btn btn-ghost btn-sm icon-sq" aria-label={`Subir ${c.name_es}`} disabled={offline || ci === 0} onClick={() => moveCat(c.id, "up")}>
                    <IconArrowUp size={15} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm icon-sq" aria-label={`Bajar ${c.name_es}`} disabled={offline || ci === cats.length - 1} onClick={() => moveCat(c.id, "down")}>
                    <IconArrowUp size={15} style={{ transform: "rotate(180deg)" }} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={offline} onClick={() => setEditing({ kind: "category", category: c })}>
                    Editar
                  </button>
                  {confirmCat === c.id ? (
                    <span className="confirm-inline" role="alertdialog" aria-label={`Confirmar eliminar ${c.name_es}`}>
                      ¿Eliminar?
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteCat(c)} disabled={offline}>
                        Sí
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmCat(null)} autoFocus>
                        No
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" disabled={offline} onClick={() => { setNotice(null); setConfirmCat(c.id); }}>
                      Eliminar
                    </button>
                  )}
                </div>
                {notice?.catId === c.id && (
                  <p className="field-error admin-notice" role="alert">
                    {notice.text}
                  </p>
                )}
                <ul className="admin-items">
                  {c.items.map((i) => (
                    <li key={i.id} className={`admin-item${i.visible ? "" : " is-hidden"}${i.sold_out ? " is-soldout" : ""}`}>
                      <button type="button" className="admin-item-main" onClick={() => setEditing({ kind: "item", item: i, categoryId: c.id })}>
                        <DishPhoto src={i.image} categorySlug={c.slug} className="admin-item-thumb" />
                        <span className="admin-item-info">
                          <span className="admin-item-name">{i.name_es}</span>
                          {i.desc_es && <span className="admin-item-desc">{i.desc_es}</span>}
                        </span>
                        <span className="admin-item-price">{priceText(i)}</span>
                      </button>
                      <div className="admin-item-switches">
                        <label className="switch switch-sm">
                          <input type="checkbox" role="switch" checked={i.visible} disabled={offline} onChange={() => toggle(i, "visible")} aria-label={`Visible: ${i.name_es}`} />
                          <span className="switch-track" aria-hidden="true" />
                          <span aria-hidden="true">Visible</span>
                        </label>
                        <label className="switch switch-sm switch-warn">
                          <input type="checkbox" role="switch" checked={i.sold_out} disabled={offline} onChange={() => toggle(i, "sold_out")} aria-label={`Agotado: ${i.name_es}`} />
                          <span className="switch-track" aria-hidden="true" />
                          <span aria-hidden="true">Agotado</span>
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>
                {!filtering && (
                  <div className="admin-cat-foot">
                    <button type="button" className="btn btn-ghost btn-sm admin-add-item" disabled={offline} onClick={() => setEditing({ kind: "item", categoryId: c.id })}>
                      <IconPlus size={15} />
                      <span>Agregar platillo a {c.name_es}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      <Sheet open={editing?.kind === "item"} onClose={close} label={editing?.kind === "item" && editing.item ? `Editar ${editing.item.name_es}` : "Nuevo platillo"}>
        {editing?.kind === "item" && (
          <ItemForm
            key={editing.item?.id ?? `new-${editing.categoryId}`}
            initial={draftFromItem(editing.item, editing.categoryId)}
            categories={cats}
            isNew={!editing.item}
            offline={offline}
            onSave={(b) => saveItem(b, editing.item?.id)}
            onDelete={editing.item ? () => deleteItem(editing.item!.id) : undefined}
          />
        )}
      </Sheet>

      <Sheet open={editing?.kind === "category"} onClose={close} label={editing?.kind === "category" && editing.category ? "Editar categoría" : "Nueva categoría"}>
        {editing?.kind === "category" && (
          <CategoryForm key={editing.category?.id ?? "new"} category={editing.category} guard={guard} offline={offline} onDone={async () => { await load(); close(); }} />
        )}
      </Sheet>
    </section>
  );
}

function CategoryForm({ category, guard, offline, onDone }: { category?: AdminCategory; guard: Guard; offline: boolean; onDone: () => void }) {
  const [f, setF] = useState({
    name_es: category?.name_es ?? "",
    name_en: category?.name_en ?? "",
    note_es: category?.note_es ?? "",
    note_en: category?.note_en ?? "",
    visible: category?.visible ?? true,
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name_es.trim()) return setErrors(["name_es"]);
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      if (category) await guard(api.patch(`/api/admin/categories/${category.id}`, f));
      else await guard(api.post("/api/admin/categories", f));
      onDone();
    } catch (err) {
      const r = toResult(err);
      if (r?.fields) setErrors(r.fields);
      else setMsg(r?.error ?? "");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };
  const err = (k: string) => (errors.includes(k) ? (k === "name_es" ? "Escribe el nombre (hasta 60 letras)." : "Texto demasiado largo.") : undefined);
  const input = (k: "name_es" | "name_en", label: string) => (
    <Field id={`cat-${k}`} label={label} error={err(k)}>
      <input id={`cat-${k}`} className="input" maxLength={60} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...describe(`cat-${k}`, err(k))} />
    </Field>
  );
  const note = (k: "note_es" | "note_en", label: string) => (
    <Field id={`cat-${k}`} label={label} error={err(k)}>
      <textarea id={`cat-${k}`} className="textarea" maxLength={300} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </Field>
  );

  return (
    <form className="item-form" onSubmit={submit} noValidate>
      <h2 className="sheet-title">{category ? `Editar: ${category.name_es}` : "Nueva categoría"}</h2>
      <div className="two-col">
        {input("name_es", "Nombre (español)")}
        {input("name_en", "Nombre (inglés)")}
        {note("note_es", "Nota (español)")}
        {note("note_en", "Nota (inglés)")}
      </div>
      <label className="switch">
        <input type="checkbox" role="switch" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} />
        <span className="switch-track" aria-hidden="true" />
        <span>Visible en el menú</span>
      </label>
      {msg && (
        <p className="field-error" role="alert">
          {msg}
        </p>
      )}
      <button className={`btn btn-primary btn-lg${busy ? " is-loading" : ""}`} disabled={offline || busy}>
        {busy && <Spinner size={17} />}
        <span>{category ? "Guardar cambios" : "Agregar categoría"}</span>
      </button>
    </form>
  );
}
