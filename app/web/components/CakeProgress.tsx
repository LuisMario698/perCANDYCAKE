"use client";

/** Pastel de tres capas que se arma desde la base conforme avanza la fila (microinteracción del estudio). */
export function CakeProgress({
  layers,
  label,
}: {
  layers: number;
  label: string;
}) {
  const colors = ["var(--magenta)", "var(--orange)", "var(--yellow)"]; // de abajo hacia arriba
  return (
    <svg
      className={`cake${layers >= 3 ? " is-ready" : ""}`}
      viewBox="0 0 220 190"
      role="img"
      aria-label={label}
    >
      <g transform="translate(0 -16)">
        <path
          className="cake-heart"
          d="M110 44c-4-10-14-16-24-14-13 2-20 16-14 29 5 11 21 21 38 30 17-9 33-19 38-30 6-13-1-27-14-29-10-2-20 4-24 14z"
        />
      </g>
      {[0, 1, 2].map((i) => {
        const y = 158 - i * 40;
        const filled = layers > i;
        return (
          <rect
            key={i}
            className={`cake-layer${filled ? " is-filled" : ""}`}
            x="18"
            y={y}
            width="184"
            height="28"
            rx="14"
            style={{
              fill: filled ? colors[i] : "transparent",
              transitionDelay: `${i * 90}ms`,
            }}
          />
        );
      })}
    </svg>
  );
}
