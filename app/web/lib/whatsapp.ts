import { money } from "./format";

export type Lang = "es" | "en";

export type OrderLine = { name: string; variant?: string; qty: number; price: number; note?: string };
export type Order = {
  mode: "dine_in" | "pickup" | "delivery";
  dine_in_type?: "with_reservation" | "without_reservation";
  party_size?: number;
  reservation_ref?: string;
  table_note?: string;
  items: OrderLine[];
  customer: { name: string; phone: string };
  pickup_time?: string;
  cake_date?: string;
  address?: string;
  references?: string;
  maps_url?: string;
  pay_with?: number;
  notes?: string;
  lang: Lang;
};

export type Reservation = {
  name: string;
  phone: string;
  date: string;
  time: string;
  party: string;
  occasion?: string;
  notes?: string;
  lang: Lang;
};

export function waLink(number: string, text: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

export const orderTotal = (items: OrderLine[]) => items.reduce((s, l) => s + l.qty * l.price, 0);

/** Mensaje al negocio: siempre en español, con el idioma del cliente indicado. */
export function buildOrderMessage(o: Order): string {
  const total = orderTotal(o.items);
  const modeText =
    o.mode === "dine_in"
      ? `Comer aquí (${o.dine_in_type === "with_reservation" ? "Con reservación" : "Sin reservación"})`
      : o.mode === "pickup"
        ? "Para llevar"
        : "A domicilio";
  const lines: string[] = [
    "*Nuevo pedido — Candy Cake*",
    `Modo: ${modeText}`,
    `Cliente: ${o.customer.name.trim()} · ${o.customer.phone}`,
    `Idioma del cliente: ${o.lang.toUpperCase()}`,
    "",
  ];
  for (const l of o.items) {
    lines.push(`• ${l.qty} × ${l.name}${l.variant ? ` (${l.variant})` : ""} — ${money(l.qty * l.price)}`);
    if (l.note?.trim()) lines.push(`  Nota: ${l.note.trim()}`);
  }
  lines.push("", `Total: ${money(total)}`);
  if (o.mode === "dine_in") {
    if (o.party_size) lines.push(`Comensales: ${o.party_size}`);
    if (o.dine_in_type === "with_reservation" && o.reservation_ref?.trim()) {
      lines.push(`Reservación: ${o.reservation_ref.trim()}`);
    } else if (o.table_note?.trim()) {
      lines.push(`Mesa / turno: ${o.table_note.trim()}`);
    }
  }
  if (o.mode === "pickup" && o.pickup_time) lines.push(`Recoger a las: ${o.pickup_time}`);
  if (o.cake_date) lines.push(`Pastel para: ${o.cake_date}`);
  if (o.mode === "delivery") {
    if (o.address?.trim()) lines.push(`Dirección: ${o.address.trim()}`);
    if (o.references?.trim()) lines.push(`Referencias: ${o.references.trim()}`);
    if (o.maps_url?.trim()) lines.push(`Ubicación: ${o.maps_url.trim()}`);
  }
  const pay = o.pay_with && o.pay_with >= total ? `, paga con ${money(o.pay_with)} (cambio ${money(o.pay_with - total)})` : "";
  lines.push(`Pago: efectivo${pay}`);
  if (o.notes?.trim()) lines.push(`Notas: ${o.notes.trim()}`);
  return lines.join("\n");
}

export function buildReservationMessage(r: Reservation): string {
  const lines = [
    "*Reservación — Candy Cake*",
    `Cliente: ${r.name.trim()} · ${r.phone}`,
    `Idioma del cliente: ${r.lang.toUpperCase()}`,
    "",
    `Fecha: ${r.date}`,
    `Hora: ${r.time}`,
    `Personas: ${r.party}`,
  ];
  if (r.occasion && r.occasion !== "Ninguna") lines.push(`Ocasión: ${r.occasion}`);
  if (r.notes?.trim()) lines.push(`Notas: ${r.notes.trim()}`);
  return lines.join("\n");
}

/** Aviso al cliente desde el panel, en su idioma. */
export function buildTableReadyMessage(lang: Lang, code: string, name: string): string {
  return lang === "en"
    ? `Hi ${name}! Your table at Candy Cake is ready. Show your code ${code} when you arrive.`
    : `¡Hola ${name}! Tu mesa en Candy Cake está lista. Muestra tu código ${code} al llegar.`;
}
