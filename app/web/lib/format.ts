export { normalizePhone } from "@shared/phone";

const mx = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });

/** $1,234 (pesos enteros). */
export function money(n: number): string {
  return "$" + mx.format(Math.round(n));
}
