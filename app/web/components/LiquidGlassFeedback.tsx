"use client";

import { IconCheck } from "./Icons";

/**
 * Emblema y notificaciones con estética Liquid Glass para acciones clave
 * (inicio de sesión, agregar al pedido, confirmar comanda o reservación).
 */
export function GlassConfirmOrb({ size = 58 }: { size?: number }) {
  return (
    <span className="glass-confirm-orb" style={{ width: size, height: size }} aria-hidden="true">
      <span className="glass-orb-halo" />
      <span className="glass-orb-core">
        <IconCheck size={Math.round(size * 0.44)} strokeWidth={2.5} />
      </span>
    </span>
  );
}

export function GlassActionToast({
  title,
  subtitle,
  position = "bottom",
  aboveBag = false,
}: {
  title: string;
  subtitle?: string;
  position?: "top" | "bottom";
  aboveBag?: boolean;
}) {
  const cls = [
    "glass-action-toast",
    position === "top" ? "is-top" : "is-bottom",
    aboveBag ? "above-bag" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls} role="status" aria-live="polite">
      <span className="glass-toast-orb" aria-hidden="true">
        <IconCheck size={14} strokeWidth={2.7} />
      </span>
      <span className="glass-toast-copy">
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </div>
  );
}
