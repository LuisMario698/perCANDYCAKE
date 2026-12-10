"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const CLOSE_MS = 230;
const DISMISS_DISTANCE = 72;
const DISMISS_VELOCITY = 0.3;

const INTERACTIVE_SELECTOR = "button, a, input, select, textarea, label, [role='button']";

function findScrollableAncestor(target: EventTarget | null, root: HTMLElement): HTMLElement {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== root) {
    const style = window.getComputedStyle(node);
    if ((style.overflowY === "auto" || style.overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return root;
}

/**
 * Bottom Sheet accesible: sube desde abajo en móvil (y en PC cuando alwaysBottom=true),
 * se cierra con Escape, tocando el fondo o deslizando hacia abajo sin rebote ni parpadeo.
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
  const backdropRef = useRef<HTMLDivElement>(null);
  // onClose va en una ref: si el padre se vuelve a pintar (p. ej. el refresco de la fila), el foco no se mueve.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const [phase, setPhase] = useState<"closed" | "open" | "closing">(open ? "open" : "closed");
  const [dragDismissing, setDragDismissing] = useState(false);

  if (open && phase !== "open") {
    setPhase("open");
    if (dragDismissing) setDragDismissing(false);
  }
  if (!open && phase === "open") {
    setPhase("closing");
  }

  useEffect(() => {
    if (open && ref.current) {
      ref.current.style.transition = "";
      ref.current.style.transform = "";
      if (backdropRef.current) {
        backdropRef.current.style.transition = "";
        backdropRef.current.style.opacity = "";
      }
    }
  }, [open]);

  useEffect(() => {
    if (phase !== "closing") return;
    const timer = setTimeout(() => {
      setPhase("closed");
      setDragDismissing(false);
    }, CLOSE_MS);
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

  const isDesktopViewport = () => typeof window !== "undefined" && window.matchMedia?.("(min-width: 720px)").matches;
  const canDragSheet = () => alwaysBottom || !isDesktopViewport();
  const xPrefix = () => (alwaysBottom && isDesktopViewport() ? "translateX(-50%) " : "");

  const drag = useRef<{
    startY: number;
    startX: number;
    startTime: number;
    dy: number;
    active: boolean;
    fromHandle: boolean;
    scroller: HTMLElement | null;
    pointerId: number;
  } | null>(null);

  const finishDrag = () => {
    const d = drag.current;
    drag.current = null;
    const el = ref.current;
    const bd = backdropRef.current;
    if (!d || !d.active || !el) return;

    el.classList.remove("is-dragging");
    const elapsed = Math.max(1, performance.now() - d.startTime);
    const velocity = d.dy / elapsed;
    const prefix = xPrefix();

    if (d.dy > DISMISS_DISTANCE || (d.dy > 24 && velocity > DISMISS_VELOCITY)) {
      // Continúa el deslizamiento desde la posición actual del dedo hasta salir por abajo, sin volver a subir.
      setDragDismissing(true);
      void el.offsetHeight;
      el.style.transition = `transform ${CLOSE_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`;
      el.style.transform = `${prefix}translateY(105%)`;
      if (bd) {
        bd.style.transition = `opacity ${CLOSE_MS}ms ease-out`;
        bd.style.opacity = "0";
      }
      closeRef.current();
    } else {
      el.style.transition = "transform 210ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = `${prefix}translateY(0px)`;
      if (bd) {
        bd.style.transition = "opacity 180ms ease-out";
        bd.style.opacity = "";
      }
      setTimeout(() => {
        if (ref.current) {
          ref.current.style.transition = "";
          ref.current.style.transform = "";
        }
        if (backdropRef.current) {
          backdropRef.current.style.transition = "";
        }
      }, 220);
    }
  };

  const startHandleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canDragSheet() || !open) return;
    if (e.target instanceof HTMLElement && e.target.closest(INTERACTIVE_SELECTOR)) return;
    drag.current = {
      startY: e.clientY,
      startX: e.clientX,
      startTime: performance.now(),
      dy: 0,
      active: true,
      fromHandle: true,
      scroller: null,
      pointerId: e.pointerId,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ref.current?.classList.add("is-dragging");
  };

  const moveHandleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !d.fromHandle || !el) return;
    d.dy = Math.max(0, e.clientY - d.startY);
    el.style.transform = `${xPrefix()}translateY(${d.dy}px)`;
    if (backdropRef.current) {
      backdropRef.current.style.opacity = String(Math.max(0.2, 1 - d.dy / 380));
    }
  };

  // También permite arrastrar hacia abajo el contenido táctil cuando el scroll interno está arriba (scrollTop <= 0).
  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!canDragSheet() || !open || !ref.current || e.touches.length !== 1) return;
    const target = e.target;
    if (target instanceof HTMLElement && target.closest("input, select, textarea, .stepper")) return;
    const scroller = findScrollableAncestor(target, ref.current);
    const inDragHeader = target instanceof HTMLElement && Boolean(target.closest("[data-sheet-drag], .sheet-grab"));
    if (!inDragHeader && scroller.scrollTop > 2) return;
    const touch = e.touches[0];
    drag.current = {
      startY: touch.clientY,
      startX: touch.clientX,
      startTime: performance.now(),
      dy: 0,
      active: false,
      fromHandle: false,
      scroller,
      pointerId: -1,
    };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || d.fromHandle || !el || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const rawDy = touch.clientY - d.startY;
    const rawDx = Math.abs(touch.clientX - d.startX);

    if (!d.active) {
      if (rawDy < 8 || rawDx > rawDy) {
        if (rawDy < -6 || rawDx > 14) drag.current = null;
        return;
      }
      if (d.scroller && d.scroller.scrollTop > 2) {
        drag.current = null;
        return;
      }
      d.active = true;
      d.startY = touch.clientY;
      d.startTime = performance.now();
      el.classList.add("is-dragging");
    }

    d.dy = Math.max(0, touch.clientY - d.startY);
    if (d.dy > 0 && e.cancelable) e.preventDefault();
    el.style.transform = `${xPrefix()}translateY(${d.dy}px)`;
    if (backdropRef.current) {
      backdropRef.current.style.opacity = String(Math.max(0.2, 1 - d.dy / 380));
    }
  };

  if (phase === "closed" && !open) return null;
  const closing = !open;
  const closingClass = closing ? (dragDismissing ? " is-drag-closing" : " is-closing") : "";

  return (
    <>
      <div ref={backdropRef} className={`sheet-backdrop${closingClass}`} onClick={onClose} aria-hidden="true" />
      <div
        className={`sheet${alwaysBottom ? " is-bottom-sheet" : ""}${className ? ` ${className}` : ""}${closingClass}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        ref={ref}
        tabIndex={-1}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={finishDrag}
        onTouchCancel={finishDrag}
      >
        <div
          className="sheet-grab"
          onPointerDown={startHandleDrag}
          onPointerMove={moveHandleDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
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
