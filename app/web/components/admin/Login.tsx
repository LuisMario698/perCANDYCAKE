"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Field } from "../Field";

export function Login({ onIn, offline }: { onIn: (email: string) => void; offline: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api.post<{ email: string }>("/api/admin/login", { email, password });
      onIn(r.email);
    } catch (err) {
      setBusy(false);
      setPassword("");
      if (err instanceof ApiError && err.status === 429) setError("Demasiados intentos desde este equipo. Espera 10 minutos y vuelve a intentar.");
      else if (err instanceof ApiError && err.status === 401) setError("El correo o la contraseña no coinciden.");
      else setError("No hay conexión con el servidor. Revisa la red e intenta de nuevo.");
    }
  };

  return (
    <main className="admin-login">
      <form className="admin-login-card" onSubmit={submit} noValidate>
        <img src="/img/logo.png" alt="Candy Cake" width={170} height={38} />
        <h1>Panel del personal</h1>
        <Field id="login-email" label="Correo">
          <input id="login-email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field id="login-pass" label="Contraseña">
          <input id="login-pass" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-block" disabled={busy || offline || !email || !password}>
          Entrar
        </button>
      </form>
    </main>
  );
}
