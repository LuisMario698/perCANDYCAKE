import type { ReactNode } from "react";

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field" data-invalid={!!error}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-err`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Atributos ARIA para un control con error o pista. */
export const describe = (id: string, error?: string, hint = false) => ({
  "aria-invalid": !!error,
  "aria-describedby": error ? `${id}-err` : hint ? `${id}-hint` : undefined,
});
