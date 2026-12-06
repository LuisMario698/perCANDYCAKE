// Puerto Peñasco (America/Hermosillo) no usa horario de verano: UTC−7 fijo.
const OFFSET_MS = -7 * 60 * 60 * 1000;

export function localNow(now: Date = new Date()): { day: string; hm: string; dow: number } {
  const local = new Date(now.getTime() + OFFSET_MS);
  const iso = local.toISOString();
  return { day: iso.slice(0, 10), hm: iso.slice(11, 16), dow: local.getUTCDay() };
}
