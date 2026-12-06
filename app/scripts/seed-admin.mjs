// Genera migrations/0003_seed_admin.sql con el hash (PBKDF2-SHA256, 100000 iteraciones) de la cuenta del panel.
// La contraseña nunca se escribe en el repo: llega por variable de entorno.
//   ADMIN_PASSWORD='...' node scripts/seed-admin.mjs            (correo por defecto admin@candy.com)
//   ADMIN_EMAIL=otra@candy.com ADMIN_PASSWORD='...' node scripts/seed-admin.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { webcrypto as crypto } from "node:crypto";

const email = (process.env.ADMIN_EMAIL ?? "admin@candy.com").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
if ([...password].length < 8) {
  console.error("Falta ADMIN_PASSWORD (mínimo 8 caracteres).");
  process.exit(1);
}
const ITER = 100000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const q = (s) => `'${s.replace(/'/g, "''")}'`;

const out = process.env.OUT ?? join(dirname(fileURLToPath(import.meta.url)), "..", "migrations", "0003_seed_admin.sql");
writeFileSync(
  out,
  `-- Generado por scripts/seed-admin.mjs. Solo contiene el hash, nunca la contraseña.\n` +
    `INSERT OR REPLACE INTO users (id, email, pass_hash, salt, iterations) VALUES (1, ${q(email)}, ${q(hex(bits))}, ${q(hex(salt))}, ${ITER});\n`,
);
console.log(`Escrito ${out} para ${email}`);
