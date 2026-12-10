"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const CLOSE_MS = 240;
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 0.55;

/**
 * Bottom Sheet accesible: sube desde abajo en móvil (modal centrado en PC), se cierra con Escape,
 * tocando el fondo o arrastrando la manija hacia abajo. Bloquea el scroll y devuelve el foco al cerrar.
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
  className = "",
  alwaysBottom = false,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  className?: string;
  alwaysBottom?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // onClose va en una ref: si el padre se vuelve a pintar (p. ej. el refresco de la fila), el foco no se mueve.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Mantiene la hoja montada durante la animación de salida.
  const [phase, setPhase] = useState<"closed" | "open" | "closing">(open ? "open" : "closed");
  if (open && phase !== "open") setPhase("open");
  if (!open && phase === "open") setPhase("closing");
  useEffect(() => {
    if (phase !== "closing") return;
    const timer = setTimeout(() => setPhase("closed"), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-skip-focus])");
    (first ?? ref.current)?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input, select, textarea")];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f.at(-1)!.focus();
        } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Arrastre de la manija hacia abajo para cerrar.
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const canDrag = () =>
    alwaysBottom || (typeof window !== "undefined" && window.matchMedia?.("(max-width: 719px)").matches);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDrag()) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ref.current?.classList.add("is-dragging");
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !ref.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    const xShift = alwaysBottom && typeof window !== "undefined" && window.innerWidth >= 720 ? "translateX(-50%) " : "";
    ref.current.style.transform = `${xShift}translateY(${d.dy}px)`;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    const el = ref.current;
    if (!d || !el) return;
    el.classList.remove("is-dragging");
    const velocity = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > DISMISS_DISTANCE || (d.dy > 36 && velocity > DISMISS_VELOCITY)) {
      el.style.transform = "";
      closeRef.current();
    } else {
      el.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "";
      setTimeout(() => {
        if (ref.current) ref.current.style.transition = "";
      }, 240);
    }
  };

  if (phase === "closed" && !open) return null;
  const closing = !open;
  return (
    <>
      <div className={`sheet-backdrop${closing ? " is-closing" : ""}`} onClick={onClose} aria-hidden="true" />
      <div
        className={`sheet${alwaysBottom ? " is-bottom-sheet" : ""}${className ? ` ${className}` : ""}${closing ? " is-closing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        ref={ref}
        tabIndex={-1}
      >
        <div
          className="sheet-grab"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-hidden="true"
        >
          <div className="sheet-handle" />
        </div>
        {children}
      </div>
    </>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, labels }: { value: number; onChange: (n: number) => void; min?: number; max?: number; labels: { less: string; more: string } }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label={labels.less} disabled={value <= min}>
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label={labels.more} disabled={value >= max}>
        +
      </button>
    </div>
  );
}
