# Candy Cake · menú digital, fila virtual y panel (demo de ViBE)

Demo en vivo: https://candycake-demo.luismario698g.workers.dev
(no se indexa en buscadores: `X-Robots-Tag: noindex`).

- **Clientes:** menú con bolsa y pedido por WhatsApp (para llevar o a domicilio), reservación por WhatsApp, fila virtual con estado en vivo. Es una PWA que se puede instalar y abrir sin conexión.
- **Negocio:** panel en `/admin` para atender la fila, prender o apagar platillos y editar los ajustes (WhatsApp, horario, minutos por grupo).

## Cómo está hecho

- `src/`: Worker de Cloudflare con Hono, que sirve la API en `/api/*`.
- `migrations/`: esquema y menú de D1 (`candycake-demo-db`).
- `web/`: Next.js con export estático (`web/out`). El Worker lo sirve como assets.
- `web/public/sw.js` y `sw-strategy.js`: service worker escrito a mano.

## Comandos (desde `app/`)

```bash
npm install && npm --prefix web install
npm run test:all      # pruebas del Worker y de la web
npm run dev           # construye la web y levanta wrangler dev en local
npm run db:local      # migraciones en la base local
npm run deploy        # construye la web y publica en Cloudflare
```

## Publicar desde cero en otra cuenta

1. `npx wrangler login`
2. `npx wrangler d1 create candycake-demo-db` y copia el `database_id` en `wrangler.jsonc`.
3. `npx wrangler d1 migrations apply candycake-demo-db --remote`
4. `./scripts/seed-remote-admin.sh`: pide la contraseña del panel sin mostrarla y guarda solo su hash.
5. `npm run deploy`

## Cambiar la contraseña del panel

Corre `./scripts/seed-remote-admin.sh`. Reemplaza la contraseña de `admin@candy.com`; para otro correo, antepone `ADMIN_EMAIL=otro@correo.com`. La contraseña nunca se escribe en el repo: el script genera un `.admin-seed.sql` temporal, que está en `.gitignore`, y lo borra al terminar. Al cambiarla se cierran las sesiones abiertas del panel.

Antes de mostrar la demo a terceros, cambia la contraseña de prueba.

## Cambiar el número de WhatsApp

Se cambia en el panel, en Ajustes. Ahí acepta un celular mexicano de 10 dígitos, o `+` y la lada si es de otro país.

## Al reemplazar imágenes o íconos

El service worker guarda `/img` e `/icons` con cache-first. Si cambias un archivo y conservas su nombre, sube `VERSION` en `web/public/sw.js` (por ejemplo, de `cc-v1` a `cc-v2`) para que los teléfonos descarguen la versión nueva.
