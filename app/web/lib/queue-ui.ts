export type QueueStatus = "waiting" | "called" | "seated" | "cancelled" | "no_show" | "expired";
export type QueueState = { code: string; status: QueueStatus; position: number | null; ahead: number | null; wait_min: number | null };

export const TOKEN_KEY = "cc_queue_token";

export const isClosed = (s: QueueStatus) => s !== "waiting" && s !== "called";

/** Capas del pastel (0–3): magenta con 2 grupos antes, + naranja con 1 o 0, + amarillo al llamarte. */
export function layersFor(s: { status: QueueStatus; ahead: number | null }): number {
  if (s.status === "called" || s.status === "seated") return 3;
  if (s.status !== "waiting" || s.ahead === null) return 0;
  if (s.ahead >= 3) return 0;
  return s.ahead === 2 ? 1 : 2;
}
