// SQL que guarda la cuenta del panel (id 1). Solo recibe el hash, nunca la contraseña.
// Cierra las sesiones abiertas y actualiza la fila en su lugar (sin borrarla, por la llave foránea de sessions).
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

export function seedSql({ email, hash, salt, iterations }) {
  return (
    `DELETE FROM sessions WHERE user_id = 1;\n` +
    `INSERT INTO users (id, email, pass_hash, salt, iterations) VALUES (1, ${q(email)}, ${q(hash)}, ${q(salt)}, ${Number(iterations)}) ` +
    `ON CONFLICT(id) DO UPDATE SET email = excluded.email, pass_hash = excluded.pass_hash, salt = excluded.salt, iterations = excluded.iterations;\n`
  );
}
