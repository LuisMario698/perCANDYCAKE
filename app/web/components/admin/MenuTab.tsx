"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { draftFromItem, type ItemBody } from "@/lib/admin-form";
import { money } from "@/lib/format";
import { fold, type AdminCategory, type AdminItem } from "@/lib/menu-types";
import { describe, Field } from "../Field";
import { Sheet } from "../Sheet";
import type { Guard } from "./AdminApp";
import { ItemForm, type SaveResult } from "./ItemForm";

type Editing = { kind: "item"; item?: AdminItem; categoryId: number } | { kind: "category"; category?: AdminCategory } | null;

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
  const [editing, setEditing] = useState<Editing>(null);
  const [notice, setNotice] = useState<{ catId: number; text: string } | null>(null);
  const [confirmCat, setConfirmCat] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setCats((await guard(api.get<{ categories: AdminCategory[] }>("/api/admin/menu"))).categories);
    } catch {}
  }, [guard]);
  useEffect(() => {
    load();
  }, [load]);

  const close = useCallback(() => setEditing(null), []);

  // Interruptores rápidos: se ven al instante y se revierten si el servidor no acepta.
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

  if (!cats) return <p className="muted">Cargando el menú…</p>;
  const query = fold(q.trim());
  const shown = cats.map((c) => ({ ...c, items: query ? c.items.filter((i) => fold(`${i.name_es} ${i.name_en}`).includes(query)) : c.items }));

  return (
    <section aria-labelledby="menu-title">
      <div className="admin-toolbar">
        <h1 id="menu-title" className="admin-title">
          Menú
        </h1>
        <input className="input admin-search" type="search" placeholder="Buscar platillo" aria-label="Buscar platillo" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn-dark" disabled={offline} onClick={() => setEditing({ kind: "category" })}>
          Agregar categoría
        </button>
      </div>

      {shown.map((c, ci) =>
        query && c.items.length === 0 ? null : (
          <section key={c.id} className="admin-cat" aria-labelledby={`cat-${c.id}`}>
            <header className="admin-cat-head">
              <h2 id={`cat-${c.id}`}>
                {c.name_es} {!c.visible && <span className="status-chip is-cancelled">Oculta</span>}
              </h2>
              <div className="row-gap">
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Subir ${c.name_es}`} disabled={offline || ci === 0} onClick={() => moveCat(c.id, "up")}>
                  ↑
                </button>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Bajar ${c.name_es}`} disabled={offline || ci === cats.length - 1} onClick={() => moveCat(c.id, "down")}>
                  ↓
                </button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={offline} onClick={() => setEditing({ kind: "category", category: c })}>
                  Editar
                </button>
                {confirmCat === c.id ? (
                  <span className="confirm-inline" role="alertdialog" aria-label={`Confirmar eliminar ${c.name_es}`}>
                    ¿Eliminar categoría?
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
            </header>
            {notice?.catId === c.id && (
              <p className="field-error admin-notice" role="alert">
                {notice.text}
              </p>
            )}
            <ul className="admin-items">
              {c.items.map((i) => (
                <li key={i.id} className={`admin-item${i.visible ? "" : " is-hidden"}`}>
                  <button type="button" className="admin-item-main" onClick={() => setEditing({ kind: "item", item: i, categoryId: c.id })}>
                    <span className="admin-item-name">{i.name_es}</span>
                    <span className="admin-item-price">{priceText(i)}</span>
                  </button>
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
                </li>
              ))}
            </ul>
            {!query && (
              <button type="button" className="btn btn-ghost btn-sm admin-add-item" disabled={offline} onClick={() => setEditing({ kind: "item", categoryId: c.id })}>
                Agregar platillo a {c.name_es}
              </button>
            )}
          </section>
        ),
      )}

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
      <button className="btn btn-primary" disabled={offline || busy}>
        {category ? "Guardar cambios" : "Agregar categoría"}
      </button>
    </form>
  );
}
