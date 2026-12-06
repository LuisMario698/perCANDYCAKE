export async function getSettings(db: D1Database): Promise<Record<string, string>> {
  const { results } = await db.prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

export async function putSettings(db: D1Database, patch: Record<string, string>): Promise<void> {
  const stmt = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  const entries = Object.entries(patch);
  if (entries.length) await db.batch(entries.map(([k, v]) => stmt.bind(k, v)));
}

export function publicConfig(s: Record<string, string>) {
  return {
    whatsapp_number: s.whatsapp_number ?? "",
    queue_open: s.queue_open === "1",
    minutes_per_party: Number(s.minutes_per_party ?? 6),
    delivery_note_es: s.delivery_note_es ?? "",
    delivery_note_en: s.delivery_note_en ?? "",
    hours_text_es: s.hours_text_es ?? "",
    hours_text_en: s.hours_text_en ?? "",
  };
}
