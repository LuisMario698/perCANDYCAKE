"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, notifyLiveSync } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import { isClosed, TOKEN_KEY, type QueueState } from "@/lib/queue-ui";
import { saveHeaderBadge } from "@/lib/orders-ui";
import { describe, Field } from "../Field";
import { IconClock, IconUsers } from "../Icons";
import { useLang } from "../LangProvider";
import { PageHeader } from "../PageHeader";
import { Stepper } from "../Sheet";
import { Spinner } from "../Skeleton";

const ERR: Record<string, Key> = { name: "err.name", phone: "err.phone", party_size: "err.party_size" };

export function QueueJoinPage() {
  const { lang, t } = useLang();
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [party, setParty] = useState(2);
  const [errors, setErrors] = useState<string[]>([]);
  const [already, setAlready] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [activeToken, setActiveToken] = useState<string | null>(null);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem("cc_customer") ?? "{}");
      setName(c.name ?? "");
      setPhone(c.phone ?? "");
    } catch {}
    api
      .get<{ open: boolean }>("/api/queue/open")
      .then((r) => setClosed(!r.open))
      .catch(() => {})
      .finally(() => setChecked(true));
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      api
        .get<QueueState>(`/api/queue/status?t=${encodeURIComponent(token)}`)
        .then((s) => {
          if (!isClosed(s.status)) {
            setActiveToken(token);
            router.replace(`/fila/estado?t=${encodeURIComponent(token)}`);
          } else localStorage.removeItem(TOKEN_KEY);
        })
        .catch((e) => {
          if (e instanceof ApiError && e.status === 404) localStorage.removeItem(TOKEN_KEY);
        });
    }
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFailed(false);
    setAlready(null);
    setBusy(true);
    try {
      const r = await api.post<{ code: string; token: string }>("/api/queue", { name, phone, party_size: party, lang });
      localStorage.setItem(TOKEN_KEY, r.token);
      saveHeaderBadge("queue", r.token, { token: r.token, code: r.code });
      notifyLiveSync();
      localStorage.setItem("cc_customer", JSON.stringify({ name: name.trim(), phone: phone.trim() }));
      router.push(`/fila/estado?t=${encodeURIComponent(r.token)}`);
    } catch (err) {
      setBusy(false);
      if (!(err instanceof ApiError) || err.offline) return setFailed(true);
      if (err.body.error === "invalid") {
        const f = (err.body.fields as string[]) ?? [];
        setErrors(f);
        document.getElementById(`q-${f[0]}`)?.focus();
      } else if (err.body.error === "already_in_line") setAlready(String(err.body.code ?? ""));
      else if (err.body.error === "queue_closed") setClosed(true);
      else setFailed(true);
    }
  };
  const err = (k: string) => (errors.includes(k) ? t(ERR[k]) : undefined);

  return (
    <>
      <PageHeader current="queue" />
      <main className="split-page">
        <section className="split-info">
          <span className="info-badge">
            {!closed && checked && <span className="live-dot" aria-hidden="true" />}
            <IconClock size={14} />
            <span>{t("q.hoursBadge")}</span>
          </span>
          <h1 className="h-display">{t("q.title")}</h1>
          <p className="lead">{t("q.lead")}</p>

          <div className="how-steps-card">
            <h2 className="how-title">{t("q.howTitle")}</h2>
            <ol className="how-list">
              <li>
                <span className="how-num">1</span>
                <span>{t("q.how1")}</span>
              </li>
              <li>
                <span className="how-num">2</span>
                <span>{t("q.how2")}</span>
              </li>
              <li>
                <span className="how-num">3</span>
                <span>{t("q.how3")}</span>
              </li>
            </ol>
          </div>
        </section>

        <section className="split-card glass-surface-card">
          {closed ? (
            <div className="callout is-clean">
              <h2 className="callout-title">{t("q.closedTitle")}</h2>
              <p>{t("q.closedBody")}</p>
              <div className="row-gap">
                <Link href="/" className="btn btn-dark btn-sm">
                  {t("offline.cta")}
                </Link>
                <Link href="/reservar" className="btn btn-ghost btn-sm">
                  {t("menu.reserveCta")}
                </Link>
              </div>
            </div>
          ) : (
            <form className="form-grid" noValidate onSubmit={submit}>
              <Field id="q-name" label={t("bag.name")} error={err("name")}>
                <input
                  id="q-name"
                  className="input"
                  autoComplete="name"
                  maxLength={40}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((x) => x.filter((f) => f !== "name"));
                  }}
                  {...describe("q-name", err("name"))}
                />
              </Field>
              <div className="field field-row qty-box" data-invalid={!!err("party_size")}>
                <span className="label" id="q-party_size">
                  {t("q.party")}
                </span>
                <Stepper value={party} onChange={setParty} min={1} max={20} labels={{ less: t("add.less"), more: t("add.more") }} />
              </div>
              <Field id="q-phone" label={t("bag.phone")} error={err("phone")} hint={t("bag.phoneHint")}>
                <input
                  id="q-phone"
                  className="input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setErrors((x) => x.filter((f) => f !== "phone"));
                  }}
                  {...describe("q-phone", err("phone"), true)}
                />
              </Field>
              {already !== null && (
                <div className="callout" role="alert">
                  <p>
                    {t("q.already")} <strong className="code-inline">{already}</strong>
                  </p>
                  {activeToken && (
                    <Link className="btn btn-dark btn-sm" href={`/fila/estado?t=${encodeURIComponent(activeToken)}`}>
                      {t("q.seeMine")}
                    </Link>
                  )}
                </div>
              )}
              {failed && (
                <p className="field-error" role="alert">
                  {t("q.joinError")}
                </p>
              )}
              <button type="submit" className={`btn btn-primary btn-block btn-lg${busy || !checked ? " is-loading" : ""}`} disabled={busy || !checked}>
                {busy || !checked ? <Spinner size={18} /> : <IconUsers size={18} />}
                <span>{t("q.join")}</span>
              </button>
            </form>
          )}
        </section>
      </main>
    </>
  );
}
