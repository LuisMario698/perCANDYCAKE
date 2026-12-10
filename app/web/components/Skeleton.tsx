"use client";

/**
 * Sistema unificado de indicadores de carga y pantallas esqueleto (skeletons)
 * para las vistas de cliente, comandas (KDS) y administración.
 */

export function Spinner({ size = 17, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`cc-spinner ${className}`.trim()}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.24" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function OrderStatusSkeleton() {
  return (
    <div className="status-skel-grid" aria-busy="true" aria-label="Cargando pedido">
      <div className="skel-surface skel-ticket">
        <span className="skel-pill w30 shimmer" />
        <span className="skel-code shimmer" />
        <span className="skel-pill w45 shimmer" />
        <div className="skel-steps">
          <span className="skel-circle shimmer" />
          <span className="skel-circle shimmer" />
          <span className="skel-circle shimmer" />
        </div>
        <span className="skel-line w70 shimmer" />
      </div>

      <div className="skel-side-stack">
        <div className="skel-surface skel-receipt">
          <span className="skel-line w45 h18 shimmer" />
          <div className="skel-receipt-rows">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skel-receipt-row">
                <span className="skel-sq shimmer" />
                <div className="skel-lines">
                  <span className="skel-line w70 shimmer" />
                  <span className="skel-line w40 shimmer" />
                </div>
                <span className="skel-line w20 shimmer" />
              </div>
            ))}
          </div>
          <div className="skel-total-row">
            <span className="skel-line w35 shimmer" />
            <span className="skel-line w25 h18 shimmer" />
          </div>
        </div>
        <span className="skel-btn-block shimmer" />
      </div>
    </div>
  );
}

export function QueueStatusSkeleton() {
  return (
    <div className="status-skel-grid" aria-busy="true" aria-label="Cargando turno">
      <div className="skel-surface skel-ticket">
        <span className="skel-pill w30 shimmer" />
        <span className="skel-code shimmer" />
        <span className="skel-cake-circle shimmer" />
        <span className="skel-line w65 shimmer" />
        <div className="skel-stats-3">
          <span className="skel-stat-box shimmer" />
          <span className="skel-stat-box shimmer" />
          <span className="skel-stat-box shimmer" />
        </div>
      </div>

      <div className="skel-surface skel-receipt">
        <span className="skel-pill w50 shimmer" />
        <span className="skel-line w60 h22 shimmer" />
        <span className="skel-line w90 shimmer" />
        <span className="skel-line w75 shimmer" />
        <span className="skel-btn-block shimmer" />
      </div>
    </div>
  );
}

export function ReservationTicketSkeleton() {
  return (
    <div className="skel-res-ticket" aria-busy="true" aria-label="Verificando reservación">
      <span className="skel-circle-lg shimmer" />
      <span className="skel-pill w30 shimmer" />
      <span className="skel-line w65 h22 shimmer" />
      <span className="skel-pill w45 shimmer" />
      <span className="skel-line w85 shimmer" />
      <span className="skel-line w70 shimmer" />
      <span className="skel-btn-block shimmer" />
    </div>
  );
}

export function AdminShellSkeleton({ mode = "admin" }: { mode?: "admin" | "kds" }) {
  return (
    <div className={mode === "kds" ? "kds-shell" : "admin-shell"} aria-busy="true" aria-label="Verificando sesión">
      {mode === "admin" ? (
        <aside className="admin-sidebar" aria-hidden="true">
          <div className="admin-side-brand">
            <span className="skel-dark-bar w60 h24" />
            <span className="skel-dark-bar w45 h12" />
          </div>
          <div className="skel-side-list">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="skel-dark-pill" />
            ))}
          </div>
        </aside>
      ) : (
        <header className="kds-topbar liquid-glass-dark" aria-hidden="true">
          <span className="skel-dark-bar w30 h24" />
          <span className="skel-dark-bar w20 h24" />
        </header>
      )}
      <div className={mode === "kds" ? "kds-main" : "admin-body"}>
        {mode === "admin" && (
          <header className="admin-bar liquid-glass-dark" aria-hidden="true">
            <span className="skel-dark-bar w35 h22" />
            <span className="skel-dark-bar w25 h22" />
          </header>
        )}
        <div className={mode === "kds" ? "" : "admin-main"}>
          <ComandaBoardSkeleton compact={mode === "admin"} />
        </div>
      </div>
    </div>
  );
}

export function ComandaBoardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="admin-skel-wrap" aria-busy="true" aria-label="Cargando comandas">
      <div className="skel-head-between">
        <span className="skel-line w35 h28 shimmer" />
        <span className="skel-pill w25 h36 shimmer" />
      </div>
      <div className="skel-kpi-grid is-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skel-surface skel-kpi">
            <span className="skel-line w50 shimmer" />
            <span className="skel-line w35 h24 shimmer" />
          </div>
        ))}
      </div>
      <div className="skel-surface skel-toolbar-bar">
        <span className="skel-input-bar shimmer" />
        <div className="skel-pills-inline">
          <span className="skel-pill w20 h32 shimmer" />
          <span className="skel-pill w20 h32 shimmer" />
          <span className="skel-pill w20 h32 shimmer" />
        </div>
      </div>
      <div className="skel-cards-grid">
        {(compact ? [0, 1] : [0, 1, 2]).map((i) => (
          <div key={i} className="skel-surface skel-kds-card">
            <div className="skel-head-between">
              <span className="skel-line w30 h20 shimmer" />
              <span className="skel-pill w25 shimmer" />
            </div>
            <span className="skel-line w85 shimmer" />
            <span className="skel-line w65 shimmer" />
            <span className="skel-btn-block h40 shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function QueueTabSkeleton() {
  return (
    <div className="admin-skel-wrap" aria-busy="true" aria-label="Cargando fila">
      <div className="skel-head-between">
        <span className="skel-line w35 h28 shimmer" />
        <span className="skel-pill w30 h40 shimmer" />
      </div>
      <div className="skel-kpi-grid is-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skel-surface skel-kpi">
            <span className="skel-line w50 shimmer" />
            <span className="skel-line w35 h24 shimmer" />
          </div>
        ))}
      </div>
      <div className="skel-surface skel-toolbar-bar">
        <span className="skel-line w35 h22 shimmer" />
        <span className="skel-pill w30 h36 shimmer" />
      </div>
      <div className="skel-cards-grid is-2">
        {[0, 1].map((i) => (
          <div key={i} className="skel-surface skel-kds-card">
            <div className="skel-head-between">
              <span className="skel-line w30 h20 shimmer" />
              <span className="skel-pill w25 shimmer" />
            </div>
            <span className="skel-line w60 h18 shimmer" />
            <span className="skel-line w80 shimmer" />
            <div className="skel-pills-inline">
              <span className="skel-pill w30 h34 shimmer" />
              <span className="skel-pill w30 h34 shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReservationsTabSkeleton() {
  return (
    <div className="admin-skel-wrap" aria-busy="true" aria-label="Cargando reservaciones">
      <div className="skel-head-between">
        <span className="skel-line w40 h28 shimmer" />
        <div className="skel-pills-inline">
          <span className="skel-pill w25 h34 shimmer" />
          <span className="skel-pill w25 h34 shimmer" />
        </div>
      </div>
      <div className="skel-cards-grid is-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skel-surface skel-kds-card">
            <div className="skel-head-between">
              <span className="skel-line w25 h20 shimmer" />
              <span className="skel-pill w30 shimmer" />
            </div>
            <span className="skel-line w55 h18 shimmer" />
            <span className="skel-line w85 shimmer" />
            <div className="skel-pills-inline">
              <span className="skel-pill w30 h34 shimmer" />
              <span className="skel-pill w30 h34 shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MenuTabSkeleton() {
  return (
    <div className="admin-skel-wrap" aria-busy="true" aria-label="Cargando catálogo del menú">
      <div className="skel-head-between">
        <span className="skel-line w30 h28 shimmer" />
        <span className="skel-pill w30 h40 shimmer" />
      </div>
      <div className="skel-surface skel-toolbar-bar">
        <span className="skel-input-bar shimmer" />
        <div className="skel-pills-inline">
          <span className="skel-pill w20 h32 shimmer" />
          <span className="skel-pill w20 h32 shimmer" />
          <span className="skel-pill w20 h32 shimmer" />
        </div>
      </div>
      <div className="skel-accordion-list">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skel-surface skel-accordion-row">
            <div className="skel-lines">
              <span className="skel-line w45 h18 shimmer" />
              <span className="skel-line w25 shimmer" />
            </div>
            <span className="skel-pill w20 h32 shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsFormSkeleton() {
  return (
    <div className="admin-panel skel-settings-card" aria-busy="true" aria-label="Cargando ajustes">
      <span className="skel-line w45 h20 shimmer" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="skel-field-group">
          <span className="skel-line w40 shimmer" />
          <span className="skel-input-bar h48 shimmer" />
        </div>
      ))}
      <span className="skel-btn-block w45 h44 shimmer" />
    </div>
  );
}
