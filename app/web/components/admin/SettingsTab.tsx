"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type Config } from "@/lib/api";
import { describe, Field } from "../Field";
import { GlassActionToast } from "../LiquidGlassFeedback";
import { SettingsFormSkeleton, Spinner } from "../Skeleton";
import type { Guard } from "./AdminApp";

type Texts = Pick<Config, "whatsapp_number" | "delivery_note_es" | "delivery_note_en" | "hours_text_es" | "hours_text_en">;
const LABELS: Record<keyof Texts, string> = {
  whatsapp_number: "WhatsApp que recibe pedidos y reservaciones",
  delivery_note_es: "Aviso de envío (español)",
  delivery_note_en: "Aviso de envío (inglés)",
  hours_text_es: "Horario mostrado (español)",
  hours_text_en: "Horario mostrado (inglés)",
};

export function SettingsTab({ guard, offline, email, onOut }: { guard: Guard; offline: boolean; email: string; onOut: () => void }) {
  const [f, setF] = useState<Texts | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    guard(api.get<Config>("/api/admin/settings"))
      .then((c) =>
        setF({
          whatsapp_number: c.whatsapp_number.replace(/^52/, ""),
          delivery_note_es: c.delivery_note_es,
          delivery_note_en: c.delivery_note_en,
          hours_text_es: c.hours_text_es,
          hours_text_en: c.hours_text_en,
        }),
      )
      .catch(() => {});
  }, [guard]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f || saving) return;
    setSaved("");
    setErrors([]);
    setSaving(true);
    try {
      const c = await guard(api.put<Config>("/api/admin/settings", f));
      setF({ ...f, whatsapp_number: c.whatsapp_number.replace(/^52/, "") });
      setSaved("Ajustes guardados.");
    } catch (err) {
      if (err instanceof ApiError && err.body.error === "invalid") setErrors((err.body.fields as string[]) ?? []);
      else setSaved("No se guardó. Revisa la conexión.");
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    try {
      await api.post("/api/admin/logout", {});
    } finally {
      onOut();
    }
  };

  const err = (k: keyof Texts) =>
    errors.includes(k) ? (k === "whatsapp_number" ? "Escribe un celular de México de 10 dígitos." : "Máximo 300 letras.") : undefined;

  return (
    <section className="admin-section settings" aria-labelledby="settings-title">
      {saved === "Ajustes guardados." && <GlassActionToast position="top" title="Ajustes guardados" subtitle="Configuración actualizada" />}
      <div className="admin-head-row">
        <h1 id="settings-title" className="admin-title">
          Ajustes
        </h1>
      </div>
      <div className="settings-grid">
        {!f ? (
          <SettingsFormSkeleton />
        ) : (
          <form className="admin-panel form-grid" onSubmit={save} noValidate>
            <h2>Lo que ve el cliente</h2>
            {(Object.keys(LABELS) as (keyof Texts)[]).map((k) => (
              <Field key={k} id={`set-${k}`} label={LABELS[k]} error={err(k)} hint={k === "whatsapp_number" ? "10 dígitos. Los mensajes de pedidos y reservaciones llegan a este número." : undefined}>
                {k === "whatsapp_number" ? (
                  <input id={`set-${k}`} className="input" type="tel" inputMode="tel" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...describe(`set-${k}`, err(k), true)} />
                ) : (
                  <textarea id={`set-${k}`} className="textarea" maxLength={300} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...describe(`set-${k}`, err(k))} />
                )}
              </Field>
            ))}
            {saved && <p role="status" className={saved.startsWith("No") ? "field-error" : "ok-text"}>{saved}</p>}
            <button className={`btn btn-primary${saving ? " is-loading" : ""}`} disabled={offline || saving}>
              {saving && <Spinner size={16} />}
              <span>Guardar ajustes</span>
            </button>
          </form>
        )}

        <div className="settings-side">
          <PasswordForm guard={guard} offline={offline} />

          <div className="admin-panel form-grid">
            <h2>Sesión</h2>
            <p className="muted">Entraste como <strong>{email}</strong>. La sesión dura 12 horas.</p>
            <button type="button" className="btn btn-ghost" onClick={logout}>
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function PasswordForm({ guard, offline }: { guard: Guard; offline: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<{ field: string; text: string } | null>(null);
  const [ok, setOk] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOk(false);
    setError(null);
    if (next.length < 8) return setError({ field: "next", text: "Usa al menos 8 caracteres." });
    if (next !== repeat) return setError({ field: "repeat", text: "Las dos contraseñas nuevas no coinciden." });
    try {
      await guard(api.post("/api/admin/password", { current, next }));
      setCurrent("");
      setNext("");
      setRepeat("");
      setOk(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setError({ field: "next", text: "Usa al menos 8 caracteres." });
      else if (err instanceof ApiError && err.status === 401) setError({ field: "current", text: "La contraseña actual no coincide." });
      else setError({ field: "", text: "No se pudo cambiar. Revisa la conexión." });
    }
  };
  const errOf = (k: string) => (error?.field === k ? error.text : undefined);

  return (
    <form className="admin-panel form-grid" onSubmit={submit} noValidate>
      <h2>Cambiar contraseña</h2>
      <Field id="pw-current" label="Contraseña actual" error={errOf("current")}>
        <input id="pw-current" className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} {...describe("pw-current", errOf("current"))} />
      </Field>
      <div className="two-col">
        <Field id="pw-next" label="Nueva contraseña" error={errOf("next")} hint="Al menos 8 caracteres.">
          <input id="pw-next" className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} {...describe("pw-next", errOf("next"), true)} />
        </Field>
        <Field id="pw-repeat" label="Repite la nueva" error={errOf("repeat")}>
          <input id="pw-repeat" className="input" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} {...describe("pw-repeat", errOf("repeat"))} />
        </Field>
      </div>
      {error && !error.field && (
        <p className="field-error" role="alert">
          {error.text}
        </p>
      )}
      {ok && (
        <p className="ok-text" role="status">
          Contraseña cambiada.
        </p>
      )}
      <button className="btn btn-dark" disabled={offline || !current || !next}>
        Cambiar contraseña
      </button>
    </form>
  );
}
