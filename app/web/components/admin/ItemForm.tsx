"use client";

import { useState } from "react";
import { BADGES, DAY_LABEL, DAYS, toItemPayload, type ItemBody, type ItemDraft } from "@/lib/admin-form";
import { t } from "@/lib/i18n";
import type { AdminCategory } from "@/lib/menu-types";
import { describe, Field } from "../Field";

/** Fotos que ya están en el sitio; el demo no sube imágenes nuevas. */
const IMAGES = [
  "/img/cat-pasteles.jpg",
  "/img/g-arrachera-completa.jpg",
  "/img/g-cafe-olla.jpg",
  "/img/g-candy-lover.jpg",
  "/img/g-pan-elote.jpg",
  "/img/g-pan-frances-famoso.jpg",
  "/img/g-pizzas.jpg",
  "/img/g-waffle-mickey.jpg",
];

const ERR: Record<string, string> = {
  name_es: "Escribe el nombre en español (hasta 80 letras).",
  name_en: "Máximo 80 letras.",
  desc_es: "Máximo 500 letras.",
  desc_en: "Máximo 500 letras.",
  price: "Solo pesos enteros, sin signos ni centavos. Déjalo vacío si el precio va por variante.",
  variants: "Cada variante necesita nombre en español y precio en pesos enteros.",
  category_id: "Elige una categoría.",
  badge: "Etiqueta no válida.",
  avail_days: "Elige días válidos.",
  avail_from: "Hora no válida (HH:MM).",
  avail_to: "Hora no válida (HH:MM).",
  image: "Elige una foto de la lista.",
};

export type SaveResult = { fields?: string[]; error?: string } | void;

export function ItemForm({
  initial,
  categories,
  isNew,
  offline,
  onSave,
  onDelete,
}: {
  initial: ItemDraft;
  categories: AdminCategory[];
  isNew: boolean;
  offline: boolean;
  onSave: (body: ItemBody) => Promise<SaveResult>;
  onDelete?: () => Promise<SaveResult>;
}) {
  const [d, setD] = useState<ItemDraft>(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof ItemDraft>(k: K, v: ItemDraft[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setErrors((e) => e.filter((f) => f !== k && !(k === "days" && f === "avail_days")));
  };
  const err = (k: string) => (errors.includes(k) ? ERR[k] : undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const r = toItemPayload(d);
    if (!r.ok) {
      setErrors(r.fields);
      document.getElementById(`it-${r.fields[0]}`)?.focus();
      return;
    }
    setBusy(true);
    const res = await onSave(r.body);
    setBusy(false);
    if (res?.fields) {
      setErrors(res.fields);
      document.getElementById(`it-${res.fields[0]}`)?.focus();
    } else if (res?.error) setMsg(res.error);
  };

  const remove = async () => {
    if (!onDelete) return;
    setBusy(true);
    const res = await onDelete();
    setBusy(false);
    if (res?.error) setMsg(res.error);
  };

  const text = (k: "name_es" | "name_en", label: string, max: number) => (
    <Field id={`it-${k}`} label={label} error={err(k)}>
      <input id={`it-${k}`} className="input" maxLength={max} value={d[k]} onChange={(e) => set(k, e.target.value)} {...describe(`it-${k}`, err(k))} />
    </Field>
  );
  const area = (k: "desc_es" | "desc_en", label: string) => (
    <Field id={`it-${k}`} label={label} error={err(k)}>
      <textarea id={`it-${k}`} className="textarea" maxLength={500} value={d[k]} onChange={(e) => set(k, e.target.value)} {...describe(`it-${k}`, err(k))} />
    </Field>
  );

  return (
    <form className="item-form" onSubmit={submit} noValidate>
      <h2 className="sheet-title">{isNew ? "Nuevo platillo" : `Editar: ${initial.name_es}`}</h2>

      <div className="two-col">
        {text("name_es", "Nombre (español)", 80)}
        {text("name_en", "Nombre (inglés)", 80)}
        {area("desc_es", "Descripción (español)")}
        {area("desc_en", "Descripción (inglés)")}
      </div>

      <div className="two-col">
        <Field id="it-category_id" label="Categoría" error={err("category_id")}>
          <select id="it-category_id" className="select" value={d.category_id} onChange={(e) => set("category_id", Number(e.target.value))}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_es}
              </option>
            ))}
          </select>
        </Field>
        <Field id="it-price" label="Precio (pesos)" error={err("price")} hint="Vacío si el precio depende de la variante.">
          <input id="it-price" className="input" inputMode="numeric" value={d.price} onChange={(e) => set("price", e.target.value)} {...describe("it-price", err("price"), true)} />
        </Field>
      </div>

      <fieldset className="variants" aria-describedby={err("variants") ? "it-variants-err" : undefined}>
        <legend>Variantes (tamaño, sabor…)</legend>
        {d.variants.map((v, i) => (
          <div className="variant-row" key={i}>
            <input
              className="input"
              id={i === 0 ? "it-variants" : undefined}
              aria-label={`Variante ${i + 1}, nombre en español`}
              placeholder="Español"
              value={v.label_es}
              onChange={(e) => set("variants", d.variants.map((x, j) => (j === i ? { ...x, label_es: e.target.value } : x)))}
            />
            <input
              className="input"
              aria-label={`Variante ${i + 1}, nombre en inglés`}
              placeholder="Inglés"
              value={v.label_en}
              onChange={(e) => set("variants", d.variants.map((x, j) => (j === i ? { ...x, label_en: e.target.value } : x)))}
            />
            <input
              className="input"
              aria-label={`Variante ${i + 1}, precio`}
              placeholder="$"
              inputMode="numeric"
              value={v.price}
              onChange={(e) => set("variants", d.variants.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))}
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set("variants", d.variants.filter((_, j) => j !== i))} aria-label={`Quitar variante ${i + 1}`}>
              Quitar
            </button>
          </div>
        ))}
        {err("variants") && (
          <p className="field-error" id="it-variants-err">
            {err("variants")}
          </p>
        )}
        {d.variants.length < 12 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set("variants", [...d.variants, { label_es: "", label_en: "", price: "" }])}>
            Agregar variante
          </button>
        )}
      </fieldset>

      <div className="two-col">
        <Field id="it-badge" label="Etiqueta" error={err("badge")}>
          <select id="it-badge" className="select" value={d.badge} onChange={(e) => set("badge", e.target.value)}>
            <option value="">Sin etiqueta</option>
            {BADGES.map((b) => (
              <option key={b} value={b}>
                {t("es", `badge.${b}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="it-image" label="Foto" error={err("image")}>
          <select id="it-image" className="select" value={d.image} onChange={(e) => set("image", e.target.value)}>
            <option value="">Sin foto</option>
            {IMAGES.map((src) => (
              <option key={src} value={src}>
                {src.replace("/img/", "").replace(/^g-/, "").replace(".jpg", "").replaceAll("-", " ")}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {d.image && <img className="item-form-photo" src={d.image} alt="" width={160} height={110} />}

      <fieldset className="days">
        <legend>Disponible (vacío = todos los días)</legend>
        <div className="day-chips">
          {DAYS.map((day) => (
            <label key={day} className="day-chip">
              <input type="checkbox" checked={d.days.includes(day)} onChange={(e) => set("days", e.target.checked ? [...d.days, day] : d.days.filter((x) => x !== day))} />
              <span>{DAY_LABEL[day]}</span>
            </label>
          ))}
        </div>
        {err("avail_days") && <p className="field-error">{err("avail_days")}</p>}
        <div className="two-col">
          <Field id="it-avail_from" label="Desde" error={err("avail_from")}>
            <input id="it-avail_from" className="input" type="time" value={d.avail_from} onChange={(e) => set("avail_from", e.target.value)} />
          </Field>
          <Field id="it-avail_to" label="Hasta" error={err("avail_to")}>
            <input id="it-avail_to" className="input" type="time" value={d.avail_to} onChange={(e) => set("avail_to", e.target.value)} />
          </Field>
        </div>
      </fieldset>

      <div className="row-gap">
        <label className="switch">
          <input type="checkbox" role="switch" checked={d.visible} onChange={(e) => set("visible", e.target.checked)} />
          <span className="switch-track" aria-hidden="true" />
          <span>Visible en el menú</span>
        </label>
        <label className="switch">
          <input type="checkbox" role="switch" checked={d.sold_out} onChange={(e) => set("sold_out", e.target.checked)} />
          <span className="switch-track" aria-hidden="true" />
          <span>Agotado</span>
        </label>
      </div>

      {msg && (
        <p className="field-error" role="alert">
          {msg}
        </p>
      )}

      <div className="item-form-actions">
        <button className="btn btn-primary" disabled={busy || offline}>
          {isNew ? "Agregar platillo" : "Guardar cambios"}
        </button>
        {onDelete &&
          (confirmDelete ? (
            <div className="confirm" role="alertdialog" aria-label="Confirmar eliminación">
              <p>¿Eliminar “{initial.name_es}” del menú? No se puede deshacer.</p>
              <div className="row-gap">
                <button type="button" className="btn btn-sm btn-danger" onClick={remove} disabled={busy || offline}>
                  Sí, eliminar
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDelete(false)} autoFocus>
                  No, conservar
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>
              Eliminar platillo
            </button>
          ))}
      </div>
    </form>
  );
}
