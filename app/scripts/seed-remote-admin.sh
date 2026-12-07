#!/bin/bash
# Guarda (o cambia) la contraseña del panel en la base remota de Cloudflare.
# Pide la contraseña sin mostrarla, guarda solo su hash y borra el archivo temporal.
set -euo pipefail
cd "$(dirname "$0")/.."
trap 'rm -f .admin-seed.sql' EXIT
read -rsp "Contraseña del panel (${ADMIN_EMAIL:-admin@candy.com}): " ADMIN_PASSWORD
echo
export ADMIN_PASSWORD
OUT=.admin-seed.sql node scripts/seed-admin.mjs
unset ADMIN_PASSWORD
npx wrangler d1 execute candycake-demo-db --remote --file=.admin-seed.sql --yes
