"use client";

import { useState } from "react";
import { CATEGORY_FALLBACK_IMAGE } from "@/lib/dish-images";

/** Foto de platillo con carga suave, efecto shimmer y respaldo visual de la categoría. */
export function DishPhoto({
  src,
  categorySlug,
  alt = "",
  className = "",
  priority = false,
}: {
  src: string | null | undefined;
  categorySlug?: string;
  alt?: string;
  className?: string;
  priority?: boolean;
}) {
  const fallback = (categorySlug && CATEGORY_FALLBACK_IMAGE[categorySlug]) || "/img/g-candy-lover.jpg";
  const resolved = src || fallback;
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const effectiveSrc = errored ? fallback : resolved;

  return (
    <span className={`dish-photo-wrap${loaded ? " is-loaded" : ""} ${className}`}>
      <img
        src={effectiveSrc}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!errored && effectiveSrc !== fallback) setErrored(true);
          else setLoaded(true);
        }}
        className="dish-photo-img"
      />
    </span>
  );
}
