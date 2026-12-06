import { normalizePhone } from "./phone";

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: string[] };

export type JoinFields = { name: string; party_size: number; phone: string; lang: "es" | "en" };

export function validateJoin(input: unknown, phoneRequired: boolean): Validation<JoinFields> {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const fields: string[] = [];
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (name.length < 1 || [...name].length > 40) fields.push("name");
  const party = o.party_size;
  if (typeof party !== "number" || !Number.isInteger(party) || party < 1 || party > 20) fields.push("party_size");
  const rawPhone = typeof o.phone === "string" ? o.phone.trim() : "";
  let phone = "";
  if (rawPhone) {
    phone = normalizePhone(rawPhone) ?? "";
    if (!phone) fields.push("phone");
  } else if (phoneRequired) fields.push("phone");
  const lang = o.lang === undefined ? "es" : o.lang;
  if (lang !== "es" && lang !== "en") fields.push("lang");
  if (fields.length) return { ok: false, fields };
  return { ok: true, value: { name, party_size: party as number, phone, lang: lang as "es" | "en" } };
}
