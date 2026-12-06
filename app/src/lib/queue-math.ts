export function estimateWait(ahead: number, minutesPerParty: number): number {
  return Math.max(5, Math.ceil((ahead * minutesPerParty) / 5) * 5);
}

export function dailyCode(n: number): string {
  return "A-" + String(n).padStart(3, "0");
}
