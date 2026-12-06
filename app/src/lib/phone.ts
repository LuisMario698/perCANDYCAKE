// Normaliza un celular al formato de wa.me (solo dígitos, con lada de país).
// Sin "+": se asume México y deben ser 10 dígitos (o 52/521 + 10).
// Con "+" y otra lada: número internacional E.164 (8 a 15 dígitos; EE. UU./Canadá exactamente 1 + 10).
export function normalizePhone(input: string): string | null {
  if (!/^[\d\s()+.-]+$/.test(input)) return null;
  const d = input.replace(/\D/g, "");
  const plus = input.trim().startsWith("+");
  if (d.length === 12 && d.startsWith("52")) return d;
  if (d.length === 13 && d.startsWith("521")) return "52" + d.slice(3);
  if (!plus) return d.length === 10 ? "52" + d : null;
  if (d.startsWith("52") || d.startsWith("0")) return null;
  if (d.startsWith("1")) return d.length === 11 ? d : null;
  return d.length >= 8 && d.length <= 15 ? d : null;
}
