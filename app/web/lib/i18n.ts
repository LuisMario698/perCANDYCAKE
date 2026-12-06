export type Lang = "es" | "en";

const dict = {
  banner: {
    es: "Demo de ViBE para Candy Cake · no es el sitio oficial · los pedidos llegan a un teléfono de prueba",
    en: "ViBE demo for Candy Cake · not the official site · orders go to a test phone",
  },
  "nav.menu": { es: "Menú", en: "Menu" },
  "nav.queue": { es: "Fila", en: "Waitlist" },
  "nav.reserve": { es: "Reservar", en: "Book a table" },
  "nav.bag": { es: "Bolsa", en: "Bag" },
  "lang.switch": { es: "English", en: "Español" },
  "offline.title": { es: "Sin conexión", en: "You're offline" },
  "offline.body": {
    es: "Esta página necesita internet. El menú sí abre sin señal si ya lo habías visto.",
    en: "This page needs internet. The menu still opens offline if you've seen it before.",
  },
  "offline.cta": { es: "Ver el menú", en: "See the menu" },
  "offline.banner": { es: "Sin conexión, reintentando…", en: "Offline, retrying…" },
  "common.loading": { es: "Cargando…", en: "Loading…" },
  "common.retry": { es: "Reintentar", en: "Try again" },
  "common.close": { es: "Cerrar", en: "Close" },
  "common.cancel": { es: "Cancelar", en: "Cancel" },
} satisfies Record<string, Record<Lang, string>>;

export type Key = keyof typeof dict;

export function t(lang: Lang, key: Key): string {
  return dict[key][lang] ?? dict[key].es;
}

/** obj[field + "_" + lang], con respaldo al español si falta la traducción. */
export function pick<T extends object>(obj: T, field: string, lang: Lang): string {
  const o = obj as Record<string, unknown>;
  const v = o[`${field}_${lang}`];
  return typeof v === "string" && v.trim() ? v : String(o[`${field}_es`] ?? "");
}

export function detectLang(stored: string | null, navigatorLang: string | undefined): Lang {
  if (stored === "es" || stored === "en") return stored;
  return navigatorLang?.toLowerCase().startsWith("en") ? "en" : "es";
}
