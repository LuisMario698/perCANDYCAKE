"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { queueActions, type StaffAction } from "@/lib/admin-form";
import type { QueueStatus } from "@/lib/queue-ui";
import { usePoll } from "@/lib/use-poll";
import { buildTableReadyMessage, waLink } from "@/lib/whatsapp";
import { Field } from "../Field";
import { IconClock, IconPlus, IconUsers, IconWhatsApp } from "../Icons";
import { Sheet, Stepper } from "../Sheet";
import { QueueTabSkeleton, Spinner } from "../Skeleton";
import type { Guard } from "./AdminApp";

type Entry = {
  id: number;
  code: string;
  name: string;
  party_size: number;
  phone: string;
  lang: "es" | "en";
  status: QueueStatus;
  source: "web" | "staff";
  waited_min: number;
};
type QueueData = { open: boolean; minutes_per_party: number; entries: Entry[] };

const STATUS: Record<QueueStatus, string> = {
  waiting: "Esperando",
  called: "Llamado",
  seated: "Sentado",
  no_show: "No llegó",
  cancelled: "Quitado",
  expired: "Expiró",
};
const ACTION: Record<StaffAction, string> = { called: "Llamar", seated: "Sentar", no_show: "No llegó", cancelled: "Quitar" };

export function QueueTab({ guard, offline }: { guard: Guard; offline: boolean }) {
  const [data, setData] = useState<QueueData | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await guard(api.get<QueueData>("/api/admin/queue")));
    } catch {}
  }, [guard]);
  usePoll(load, 5000, !offline);
  useEffect(() => {
    if (!offline) load();
  }, [offline, load]);

  const act = async (e: Entry, to: StaffAction) => {
    setNotice("");
    if (to === "called" && e.phone) window.open(waLink(e.phone, buildTableReadyMessage(e.lang, e.code, e.name)), "_blank", "noopener");
    setBusy(e.id);
    try {
      await guard(api.patch(`/api/admin/queue/${e.id}`, { status: to }));
      await load();
    } catch {
      setNotice(`No se pudo actualizar ${e.code}. Revisa la conexión e intenta de nuevo.`);
    } finally {
      setBusy(null);
    }
  };

  const saveSettings = async (patch: Partial<{ queue_open: boolean; minutes_per_party: number }>) => {
    if (!data) return;
    const prev = data;
    setData({ ...data, ...(patch.queue_open !== undefined && { open: patch.queue_open }), ...(patch.minutes_per_party && { minutes_per_party: patch.minutes_per_party }) });
    try {
      await guard(api.put("/api/admin/settings", patch));
    } catch {
      setData(prev);
      setNotice("No se guardó el cambio. Revisa la conexión.");
    }
  };

  if (!data) return <QueueTabSkeleton />;
  const active = data.entries.filter((e) => e.status === "waiting" || e.status === "called");
  const waitingCount = active.filter((e) => e.status === "waiting").length;
  const calledCount = active.filter((e) => e.status === "called").length;
  const done = data.entries.filter((e) => !(e.status === "waiting" || e.status === "called"));
  const seatedCount = done.filter((e) => e.status === "seated").length;

  return (
    <section className="admin-section" aria-labelledby="queue-title">
      <div className="admin-head-row sticky-bar">
        <h1 id="queue-title" className="admin-title">
          Fila de hoy <span className="admin-count">{active.length}</span>
        </h1>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)} disabled={offline}>
          <IconPlus size={18} />
          <span>Agregar a la fila</span>
        </button>
      </div>

      <div className="admin-kpis">
        <div className="kpi-card">
          <span className="kpi-label">En espera</span>
          <strong className="kpi-val">{waitingCount}</strong>
        </div>
        <div className={`kpi-card${calledCount > 0 ? " is-accent" : ""}`}>
          <span className="kpi-label">Llamados</span>
          <strong className="kpi-val">{calledCount}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Sentados hoy</span>
          <strong className="kpi-val">{seatedCount}</strong>
        </div>
      </div>

      <div className="admin-controls-card">
        <label className="switch">
          <input type="checkbox" role="switch" checked={data.open} disabled={offline} onChange={(ev) => saveSettings({ queue_open: ev.target.checked })} />
          <span className="switch-track" aria-hidden="true" />
          <span className="switch-live">
            {data.open && <span className="live-dot" aria-hidden="true" />}
            <span>{data.open ? "Fila abierta" : "Fila cerrada"}</span>
          </span>
        </label>
        <div className="mpp">
          <span id="mpp-label">Min. por grupo</span>
          <Stepper
            value={data.minutes_per_party}
            min={1}
            max={60}
            onChange={(n) => !offline && saveSettings({ minutes_per_party: n })}
            labels={{ less: "Un minuto menos por grupo", more: "Un minuto más por grupo" }}
          />
        </div>
      </div>

      {notice && (
        <p className="field-error admin-notice" role="alert">
          {notice}
        </p>
      )}

      {active.length === 0 ? (
        <div className="admin-empty">
          <span className="admin-empty-ico" aria-hidden="true">
            <IconUsers size={28} />
          </span>
          <p>No hay nadie esperando.</p>
          <p className="muted">{data.open ? "Quien se anote desde su teléfono aparece aquí en segundos." : "La fila está cerrada: ábrela con el interruptor para recibir lugares."}</p>
        </div>
      ) : (
        <ol className="queue-cards">
          {active.map((e, i) => {
            const waitClass = e.waited_min >= 35 ? " is-urgent" : e.waited_min >= 20 ? " is-warn" : "";
            return (
              <li key={e.id} className={`queue-card is-${e.status}`}>
                <div className="queue-card-head">
                  <span className="queue-pos" aria-label={`Lugar ${i + 1}`}>
                    {i + 1}
                  </span>
                  <span className="queue-code">{e.code}</span>
                  <span className={`status-chip is-${e.status}`}>{STATUS[e.status]}</span>
                </div>
                <p className="queue-name">{e.name}</p>
                <p className="queue-meta">
                  <span className="meta-pill">
                    <IconUsers size={13} />
                    <span>
                      {e.party_size} {e.party_size === 1 ? "persona" : "personas"}
                    </span>
                  </span>
                  <span className={`meta-pill${waitClass}`}>
                    <IconClock size={13} />
                    <span>{e.waited_min} min esperando</span>
                  </span>
                  {e.lang === "en" && <span className="lang-chip">EN</span>}
                  {!e.phone && <span className="lang-chip">Sin teléfono</span>}
                </p>
                <div className="queue-actions">
                  {queueActions(e.status).map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={`btn btn-sm ${a === "called" ? "btn-primary" : a === "seated" ? "btn-dark" : "btn-ghost"}`}
                      disabled={offline || busy === e.id}
                      onClick={() => act(e, a)}
                    >
                      {a === "called" && e.phone && <IconWhatsApp size={15} />}
                      <span>{a === "called" && e.status === "called" ? "Reenviar" : ACTION[a]}</span>
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {done.length > 0 && (
        <div className="queue-done">
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {showDone ? "Ocultar atendidos" : `Ver atendidos hoy (${done.length})`}
          </button>
          {showDone && (
            <ul className="done-list">
              {done.map((e) => (
                <li key={e.id} className="done-item">
                  <strong>{e.code}</strong>
                  <span className="done-name">{e.name}</span>
                  <span className="muted">{e.party_size} p.</span>
                  <span className={`status-chip is-${e.status}`}>{STATUS[e.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <AddSheet open={adding} onClose={() => setAdding(false)} guard={guard} onAdded={load} />
    </section>
  );
}

function AddSheet({ open, onClose, guard, onAdded }: { open: boolean; onClose: () => void; guard: Guard; onAdded: () => void }) {
  const [name, setName] = useState("");
  const [party, setParty] = useState(2);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);

  const close = useCallback(() => {
    setName("");
    setPhone("");
    setParty(2);
    setErrors([]);
    setMsg("");
    onClose();
  }, [onClose]);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setMsg("");
    try {
      await guard(api.post("/api/admin/queue", { name, party_size: party, phone, lang: "es" }));
      onAdded();
      close();
    } catch (e) {
      if (e instanceof ApiError && e.body.error === "invalid") setErrors((e.body.fields as string[]) ?? []);
      else if (e instanceof ApiError && e.body.error === "already_in_line") setMsg(`Ese teléfono ya tiene el lugar ${String(e.body.code)}.`);
      else setMsg("No se pudo agregar. Revisa la conexión.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={close} label="Agregar a la fila">
      <form className="form-grid" onSubmit={submit} noValidate>
        <h2 className="sheet-title">Agregar a la fila</h2>
        <Field id="add-name" label="Nombre" error={errors.includes("name") ? "Escribe un nombre (hasta 40 letras)." : undefined}>
          <input id="add-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="field field-row qty-box">
          <span className="label">Personas</span>
          <Stepper value={party} onChange={setParty} min={1} max={20} labels={{ less: "Una persona menos", more: "Una persona más" }} />
        </div>
        <Field id="add-phone" label="Teléfono (opcional)" hint="Para avisarle por WhatsApp. Déjalo vacío si llegó sin teléfono." error={errors.includes("phone") ? "Revisa el número: 10 dígitos, o + y la lada si es extranjero." : undefined}>
          <input id="add-phone" className="input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        {msg && (
          <p className="field-error" role="alert">
            {msg}
          </p>
        )}
        <button className={`btn btn-primary btn-block btn-lg${busy ? " is-loading" : ""}`} disabled={busy}>
          {busy && <Spinner size={17} />}
          <span>Agregar</span>
        </button>
      </form>
    </Sheet>
  );
}
