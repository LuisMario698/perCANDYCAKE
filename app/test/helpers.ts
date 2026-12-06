import { env, exports } from "cloudflare:workers";
import { hashPassword } from "../src/lib/crypto";

export const call = (path: string, init: RequestInit = {}) => exports.default.fetch(`http://x${path}`, init);

export function jsonInit(method: string, body: unknown, cookie?: string): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  };
}

/** Crea un usuario de prueba, inicia sesión y devuelve la cookie. */
export async function adminCookie(): Promise<string> {
  const h = await hashPassword("prueba-segura-1");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM login_attempts"),
    env.DB.prepare("INSERT OR REPLACE INTO users (id, email, pass_hash, salt, iterations) VALUES (99, 'staff@candy.com', ?, ?, ?)").bind(
      h.hash,
      h.salt,
      h.iterations,
    ),
  ]);
  const res = await call("/api/admin/login", jsonInit("POST", { email: "staff@candy.com", password: "prueba-segura-1" }));
  return (res.headers.get("Set-Cookie") ?? "").split(";")[0];
}
