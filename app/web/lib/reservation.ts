import { normalizePhone } from "./format";
import type { Lang } from "./i18n";
import type { Reservation } from "./whatsapp";

export type ReservationForm = { name: string; phone: string; date: string; time: string; party: string; occasion: string; notes: string };
export const emptyReservation: ReservationForm = { name: "", phone: "", date: "", time: "", party: "", occasion: "none", notes: "" };

export const PARTY_OPTIONS = ["1", "2", "3", "4", "5", "6", "7-10", "10+"] as const;
export const OCCASIONS = ["none", "birthday", "anniversary", "family", "business", "other"] as const;

const PARTY_ES: Record<string, string> = { "7-10": "7 a 10", "10+": "Más de 10" };
export const OCCASION_TEXT: Record<string, { es: string; en: string }> = {
  none: { es: "Ninguna", en: "None" },
  birthday: { es: "Cumpleaños", en: "Birthday" },
  anniversary: { es: "Aniversario", en: "Anniversary" },
  family: { es: "Familiar", en: "Family" },
  business: { es: "Negocios", en: "Business" },
  other: { es: "Otra", en: "Other" },
};

export function timeSlots(): string[] {
  const out: string[] = [];
  for (let m = 13 * 60; m <= 21 * 60; m += 15) out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  return out;
}

export function validateReservation(f: ReservationForm, today: string): string[] {
  const e: string[] = [];
  const name = f.name.trim();
  if (!name || [...name].length > 40) e.push("name");
  if (!normalizePhone(f.phone)) e.push("phone");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || f.date < today) e.push("date");
  if (!timeSlots().includes(f.time)) e.push("time");
  if (!(PARTY_OPTIONS as readonly string[]).includes(f.party)) e.push("party");
  return e;
}

export function toReservation(f: ReservationForm, lang: Lang): Reservation {
  const [y, m, d] = f.date.split("-");
  return {
    name: f.name.trim(),
    phone: normalizePhone(f.phone) ?? f.phone,
    date: `${d}/${m}/${y}`,
    time: f.time,
    party: PARTY_ES[f.party] ?? f.party,
    occasion: OCCASION_TEXT[f.occasion]?.es,
    notes: f.notes,
    lang,
  };
}
