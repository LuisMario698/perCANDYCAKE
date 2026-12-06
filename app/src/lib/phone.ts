// Normaliza un celular mexicano a "52" + 10 dígitos (formato de wa.me).
export function normalizePhone(input: string): string | null {
  if (!/^[\d\s()+.-]+$/.test(input)) return null;
  const d = input.replace(/\D/g, "");
  if (d.length === 10) return "52" + d;
  if (d.length === 12 && d.startsWith("52")) return d;
  if (d.length === 13 && d.startsWith("521")) return "52" + d.slice(3);
  return null;
}
