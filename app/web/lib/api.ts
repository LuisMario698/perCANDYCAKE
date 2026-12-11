export class ApiError extends Error {
  constructor(
    public status: number,
    public body: Record<string, unknown>,
    public offline = false,
  ) {
    super(offline ? "offline" : `HTTP ${status}`);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: method === "GET" ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, {}, true);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  del: <T>(path: string) => request<T>("DELETE", path, {}),
};

/** Purga la caché de datos del Service Worker y avisa a pestañas abiertas cuando cambia el menú o ajustes. */
export function notifyPublicDataChanged(): void {
  if (typeof window === "undefined") return;
  try {
    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((k) => k.endsWith("-data")).map((k) => caches.delete(k))))
        .catch(() => {});
    }
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("cc_public_data");
      ch.postMessage({ ts: Date.now() });
      ch.close();
    }
  } catch {}
}

/** Avisa a otras pestañas abiertas (cliente / comandas / admin) para sincronizar estado de inmediato. */
export function notifyLiveSync(): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const ch = new BroadcastChannel("cc_live_sync");
    ch.postMessage({ ts: Date.now() });
    ch.close();
  } catch {}
}

export type Config = {
  whatsapp_number: string;
  queue_open: boolean;
  minutes_per_party: number;
  delivery_note_es: string;
  delivery_note_en: string;
  hours_text_es: string;
  hours_text_en: string;
};
