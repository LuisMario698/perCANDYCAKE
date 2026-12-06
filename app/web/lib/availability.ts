import type { Lang } from "./i18n";

export type Avail = { avail_days: string | null; avail_from: string | null; avail_to: string | null };
export type LocalNow = { day: string; hm: string; dow: number };

// Lunes primero y domingo al final, como se dice "sábado y domingo".
const ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_NAMES: Record<Lang, Record<string, string>> = {
  es: { mon: "lun", tue: "mar", wed: "mié", thu: "jue", fri: "vie", sat: "sáb", sun: "dom" },
  en: { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" },
};
const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function clock(hm: string): { text: string; mer: "a.m." | "p.m." } {
  const [h, m] = hm.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { text: m ? `${h12}:${String(m).padStart(2, "0")}` : String(h12), mer: h < 12 ? "a.m." : "p.m." };
}

function range(from: string, to: string): string {
  const a = clock(from);
  const b = clock(to);
  return a.mer === b.mer ? `${a.text}–${b.text} ${b.mer}` : `${a.text} ${a.mer}–${b.text} ${b.mer}`;
}

function days(list: string, lang: Lang): string {
  const names = ORDER.filter((d) => list.split(",").includes(d)).map((d) => DAY_NAMES[lang][d]);
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} ${lang === "es" ? "y" : "&"} ${names.at(-1)}`;
}

export function availabilityLabel(item: Avail, lang: Lang): string | null {
  const hasHours = !!(item.avail_from && item.avail_to);
  if (!item.avail_days && !hasHours) return null;
  const parts = [item.avail_days ? days(item.avail_days, lang) : "", hasHours ? range(item.avail_from!, item.avail_to!) : ""].filter(Boolean);
  return `${lang === "es" ? "Disponible" : "Available"} ${parts.join(", ")}`;
}

export function isAvailableNow(item: Avail, now: LocalNow): boolean {
  if (item.avail_days && !item.avail_days.split(",").includes(DOW[now.dow])) return false;
  if (item.avail_from && now.hm < item.avail_from) return false;
  if (item.avail_to && now.hm >= item.avail_to) return false;
  return true;
}
