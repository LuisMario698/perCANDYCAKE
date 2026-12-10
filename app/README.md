# Candy Cake · Menú digital, comandas en vivo, fila virtual y administración

Sitio desplegado: https://candycake.luismario698g.workers.dev
(no se indexa en buscadores: `X-Robots-Tag: noindex`).

- **Clientes (`/`):**
  - Menú digital editorial con landing del establecimiento, fotografía en los 106 platillos y **Bottom Sheet nativo** (con cierre por arrastre) para seleccionar variantes, tamaños, cantidad y notas de cocina.
  - Envío directo de pedidos a cocina (`/api/orders`) en 3 modalidades (**Comer aquí** con o sin reservación, **Para llevar** y **A domicilio**) con seguimiento en tiempo real en `/pedido` (`Recibido` → `En cocina` → `Listo`), manteniendo WhatsApp como canal complementario opcional.
  - Reservación directa en `/reservar` con folio y seguimiento de confirmación (más opción de WhatsApp).
  - Fila virtual matutina en `/fila` y `/fila/estado`.
  - Instalable como PWA (`/manifest.webmanifest`) con soporte sin conexión para consultar el menú.
- **Cocina y mostrador (`/comandas`):**
  - Panel KDS dedicado (instalable como PWA independiente con `/comandas.webmanifest`), tablero Kanban de 3 columnas en PC y vista por etapas en teléfono, alerta sonora opcional, buscador instantáneo, cronómetro por comanda, cálculo de cambio en efectivo y avance en un toque.
- **Administración (`/admin`):**
  - Panel adaptable a teléfono (barra inferior de 5 pestañas) y PC (barra lateral fija) para operar Fila, Comandas, Reservaciones, Menú (visible, agotado, precios, variantes, fotos) y Ajustes.

## Cómo está hecho

- `src/`: Worker de Cloudflare con Hono, que sirve la API en `/api/*`.
- `migrations/`: esquema, menú, catálogo de imágenes y tablas de comandas/reservaciones en D1 (`candycake-demo-db`).
- `web/`: Next.js 16 con export estático (`web/out`). El Worker lo sirve como assets.
- `web/public/sw.js` (`cc-v8`) y `sw-strategy.js`: service worker escrito a mano.

## Comandos (desde `app/`)

```bash
npm install && npm --prefix web install
npm run test:all      # pruebas del Worker y de la web (correr antes de publicar)
npm run test          # solo pruebas del Worker
npm run test:web      # solo pruebas unitarias y de componentes web
npm run dev           # construye la web y levanta wrangler dev en local
npm run db:local      # aplica migraciones D1 en la base local
npm run deploy        # construye la web y publica en Cloudflare
```

## Publicar desde cero en otra cuenta

1. `npx wrangler login`
2. `npx wrangler d1 create candycake-demo-db` y copia el `database_id` en `wrangler.jsonc`.
3. `npx wrangler d1 migrations apply candycake-demo-db --remote`
4. `./scripts/seed-remote-admin.sh`: pide la contraseña del panel sin mostrarla y guarda solo su hash.
5. `npm run deploy`

## Cambiar la contraseña del panel

Corre `./scripts/seed-remote-admin.sh` (o cámbiala desde `/admin` → Ajustes). Reemplaza la contraseña de `admin@candy.com`; para otro correo, antepone `ADMIN_EMAIL=otro@correo.com`. Al cambiarla se cierran las sesiones abiertas del panel.

## Al reemplazar imágenes o íconos

El service worker guarda `/img` e `/icons` con `cache-first`. Si reemplazas un archivo conservando su nombre, sube `VERSION` en `web/public/sw.js` (por ejemplo, de `cc-v6` a `cc-v7`) para que los teléfonos descarguen la versión nueva.
