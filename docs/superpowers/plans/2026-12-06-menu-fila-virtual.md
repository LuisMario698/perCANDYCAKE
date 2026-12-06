# Menú digital, fila virtual y panel de Candy Cake — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Demo funcional para Candy Cake: menú bilingüe con bolsa que se envía por WhatsApp (para llevar o a domicilio), reservación por WhatsApp, fila virtual en vivo y panel administrativo, publicada en Cloudflare.

**Architecture:** Un Worker de Cloudflare en TypeScript sirve `public/` como assets estáticos y una API JSON con Hono bajo `/api/*`; los datos viven en D1. El frontend es HTML, CSS y JavaScript ES modules sin paso de compilación. Toda la lógica que decide algo (espera, fechas locales, teléfonos, mensajes de WhatsApp, validación) vive en funciones puras con pruebas.

**Tech Stack:** Cloudflare Workers + static assets, D1, Hono 4, TypeScript, Vitest + `@cloudflare/vitest-pool-workers`, Wrangler 4.

**Spec:** `docs/superpowers/specs/2026-12-06-menu-fila-virtual-design.md`

## Global Constraints

- Todo el proyecto vive en `app/`; comandos desde `app/`.
- Worker `candycake-demo`; base D1 `candycake-demo-db`, binding `DB`; assets binding `ASSETS`, directorio `public/`, `run_worker_first: ["/api/*"]`.
- Zona horaria de negocio: `America/Hermosillo`, UTC−7 fijo (sin horario de verano). Nunca usar la fecha UTC para "hoy".
- WhatsApp destino inicial: `526381165691`; enlaces `https://wa.me/<número>?text=<encodeURIComponent(mensaje)>`.
- Mensajes de WhatsApp al negocio siempre en español, con línea "Idioma del cliente: ES|EN". Aviso al cliente desde el panel en el idioma del cliente.
- Precios enteros en MXN; mostrar `$1,234` (es-MX). Pago solo en efectivo.
- Todas las respuestas con `X-Robots-Tag: noindex`; todas las páginas con `<meta name="robots" content="noindex">` y la franja: "Demo de ViBE para Candy Cake · no es el sitio oficial · los pedidos llegan a un teléfono de prueba" (EN: "ViBE demo for Candy Cake · not the official site · orders go to a test phone").
- Identidad: crema `#FFF9F0`, café `#4E2C20`, magenta `#B32B59`, naranja `#EC861A` (solo relleno, nunca texto sobre crema), amarillo `#F4C200`, verde éxito `#1F7A36`; Poppins 600/700 + Inter 400–600.
- Texto de base o de usuario se inserta con `textContent` o escapado; nunca `innerHTML` con datos.
- Contraseñas PBKDF2-SHA256, 100000 iteraciones, sal de 16 bytes; sesión 12 h, cookie `cc_session` `HttpOnly; Secure; SameSite=Strict; Path=/`.
- La contraseña de prueba nunca se escribe en el repo: llega por `ADMIN_PASSWORD` al correr `scripts/seed-admin.mjs`.
- Commits por tarea en la rama `feature/menu-fila` (nunca en `main`), con el pie de atribución de la sesión.

## Review Focus

1. Teléfonos escritos de cualquier forma ("638 116 5691", "+52 1 638-116-5691", "6381165691") deben normalizarse a `52` + 10 dígitos para `wa.me` y para "un lugar activo por teléfono" → Task 3 (`normalizePhone`) y Task 4.
2. Nombres y notas con `&`, `#`, `?`, saltos de línea, ñ y emoji deben llegar intactos a WhatsApp → Task 6 (`buildOrderMessage` con "Pan & café ñ 🎂").
3. Dos tablets o un doble toque sobre el mismo lugar ("Llamar" dos veces, "Sentar" a alguien ya sentado) no deben romper ni revivir lugares cerrados → Task 7 (transiciones idempotentes).
4. Al editar el menú: platillo con precio vacío, variantes vacías o categoría con platillos que se intenta borrar no deben romper `/api/menu` → Task 7 y Task 2.
5. Cerca de medianoche UTC (17:00 en Sonora) la fila no debe cambiar de día → Task 3 (`localDay`).

---

### Task 1: Proyecto base, esquema D1 y `/api/config`

**Files:**
- Create: `app/package.json`, `app/wrangler.jsonc`, `app/tsconfig.json`, `app/vitest.config.ts`, `app/.gitignore` (`node_modules`, `.wrangler`, `.dev.vars`)
- Create: `app/migrations/0001_schema.sql`
- Create: `app/src/index.ts`, `app/src/env.ts`, `app/src/db/settings.ts`
- Create: `app/public/index.html` (marcador temporal)
- Test: `app/test/config.test.ts`

**Interfaces:**
- Produces: `type Env = { DB: D1Database; ASSETS: Fetcher }` en `src/env.ts`; `app: Hono<{ Bindings: Env }>` exportado por defecto en `src/index.ts`; `getSettings(db): Promise<Record<string,string>>`, `putSettings(db, patch: Record<string,string>): Promise<void>` en `src/db/settings.ts`.
- `GET /api/config` → `{ whatsapp_number, queue_open: boolean, minutes_per_party: number, delivery_note_es, delivery_note_en, hours_text_es, hours_text_en }`.

- [ ] **Step 1:** Crear rama `feature/menu-fila`, inicializar `app/` e instalar `hono`, y en dev `wrangler`, `typescript`, `vitest`, `@cloudflare/vitest-pool-workers`, `@cloudflare/workers-types`. Scripts: `dev` (`wrangler dev`), `test` (`vitest run`), `db:local` (`wrangler d1 migrations apply candycake-demo-db --local`), `deploy`. `database_id` en `wrangler.jsonc` = `"00000000-0000-0000-0000-000000000000"` hasta la Task 12.
- [ ] **Step 2:** Escribir `0001_schema.sql` con las tablas del spec §7.3 (`categories`, `items` con `avail_days/avail_from/avail_to`, `queue` con `day` y estados `waiting|called|seated|cancelled|no_show|expired`, `settings`, `users`, `sessions`, `login_attempts`), índices `queue(day,status)` y `queue(phone,day)`, e inserts de settings: `queue_open='1'`, `minutes_per_party='6'`, `whatsapp_number='526381165691'`, `delivery_note_es='El costo de envío se confirma por WhatsApp.'`, `delivery_note_en='Delivery fee is confirmed on WhatsApp.'`, `hours_text_es='Todos los días · Pastelería 7:30 a.m.–9:00 p.m. · Desayunos 8:00 a.m.–1:00 p.m. · Lunch y cena 1:00–9:00 p.m.'`, `hours_text_en='Every day · Bakery 7:30 a.m.–9:00 p.m. · Breakfast 8:00 a.m.–1:00 p.m. · Lunch & dinner 1:00–9:00 p.m.'`.
- [ ] **Step 3: Write the failing test** en `test/config.test.ts`: `GET /api/config` responde 200, `whatsapp_number === "526381165691"`, `queue_open === true`, `minutes_per_party === 6`, y cabecera `x-robots-tag` contiene `noindex`. `vitest.config.ts` aplica las migraciones con `readD1Migrations` antes de cada archivo.
- [ ] **Step 4:** Run `npm test -- config` → FAIL (ruta inexistente).
- [ ] **Step 5:** Implementar `src/index.ts` (middleware que agrega `X-Robots-Tag: noindex, nofollow` a toda respuesta, ruta `/api/config`, y `app.all('*', c => c.env.ASSETS.fetch(c.req.raw))` para lo demás) y `src/db/settings.ts`.
- [ ] **Step 6:** Run `npm test -- config` → PASS.
- [ ] **Step 7: Commit** `feat(app): proyecto Worker con D1 y /api/config`.

### Task 2: Menú real, seed y `GET /api/menu`

**Files:**
- Create: `app/data/menu.json`, `app/scripts/build-menu-seed.mjs`, `app/migrations/0002_seed_menu.sql` (generado)
- Create: `app/src/db/menu.ts`, `app/src/routes/public.ts`
- Copy: imágenes de galería de candycakepco.com a `app/public/img/` (`logo.png`, `g-arrachera-completa.jpg`, `g-cafe-olla.jpg`, `g-candy-lover.jpg`, `g-pan-elote.jpg`, `g-pan-frances-famoso.jpg`, `g-pizzas.jpg`, `g-waffle-mickey.jpg`), reducidas a 900 px de ancho
- Test: `app/test/menu.test.ts`

**Interfaces:**
- `menu.json`: `{ categories: [{ slug, name_es, name_en, note_es, note_en, items: [{ name_es, name_en, desc_es, desc_en, price: number|null, variants: [{label_es,label_en,price}], badge: "signature"|"favorito"|"nuevo"|"ninos"|"ligero"|null, avail_days: "sat,sun"|null, avail_from: "HH:MM"|null, avail_to: "HH:MM"|null, image: string|null }] }] }`.
- `listPublicMenu(db): Promise<PublicCategory[]>` en `src/db/menu.ts`; `PublicCategory = { id, slug, name_es, name_en, note_es, note_en, items: PublicItem[] }`, `PublicItem` = columnas de `items` sin `visible`, con `variants` ya parseado y `sold_out: boolean`.
- `publicRoutes: Hono<{Bindings: Env}>` montado en `/api`.

- [ ] **Step 1:** Capturar `menu.html` y `pasteles.html` del sitio y escribir `menu.json` con todas las categorías en el orden del sitio (Desayunos, Omelettes, Hot cakes y waffles, Hamburguesas, Lunch y cena, Pastas, Ensaladas y sopas, Pizzas, Sandwiches, Sweet, Especiales, Bebidas, Pasteles), con precios exactos y traducciones al inglés. Pasteles: 11 sabores, variantes `Mediano (10–15 personas)` y `Grande (20–30 personas)` con 500/700, salvo Zanahoria y Chocolate Alemán con 550/750. Hamburguesas: `avail_days="sat,sun"`, `avail_from="13:00"`, `avail_to="21:00"`. Platillos con "$ —" en el sitio llevan `price: null`.
- [ ] **Step 2:** `build-menu-seed.mjs` convierte `menu.json` en `0002_seed_menu.sql` (escapando comillas simples; `sort` según orden). Correrlo.
- [ ] **Step 3: Write the failing test** `test/menu.test.ts`: categorías llegan en orden con `pasteles` al final; `Arrachera Sonora` precio 355 y badge `signature`; `Chilaquiles` tiene 8 variantes y la de camarón cuesta 275; `Zanahoria` variantes `[550, 750]`; tras `UPDATE items SET visible=0` en uno, ya no aparece; un item con `price NULL` y `variants '[]'` sale con `price: null, variants: []`.
- [ ] **Step 4:** Run `npm test -- menu` → FAIL.
- [ ] **Step 5:** Implementar `listPublicMenu` y `GET /api/menu` (solo categorías e items `visible=1`, orden por `sort`).
- [ ] **Step 6:** Run `npm test -- menu` → PASS. Revisar a mano 10 precios contra el sitio.
- [ ] **Step 7: Commit** `feat(menu): menú real con seed y /api/menu`.

### Task 3: Lógica pura de tiempo, teléfono y espera

**Files:**
- Create: `app/src/lib/time.ts`, `app/src/lib/phone.ts`, `app/src/lib/queue-math.ts`
- Test: `app/test/lib.test.ts`

**Interfaces:**
- `localNow(now?: Date): { day: string /*YYYY-MM-DD*/, hm: string /*HH:MM*/, dow: number /*0=dom*/ }` (UTC−7).
- `normalizePhone(input: string): string | null` → `"52"` + 10 dígitos; acepta 10 dígitos, `52`+10, `521`+10, con espacios, guiones, paréntesis y `+`; otro → `null`.
- `estimateWait(ahead: number, minutesPerParty: number): number` → `max(5, ceil(ahead*mpp/5)*5)`.
- `dailyCode(n: number): string` → `"A-" + n` con 3 dígitos (`A-001`).

- [ ] **Step 1: Write the failing test** con: `localNow(new Date("2026-12-06T06:30:00Z")).day === "2026-12-05"` y `.hm === "23:30"`; `localNow(new Date("2026-12-06T20:00:00Z")).hm === "13:00"`; `normalizePhone("638 116 5691") === "526381165691"`, igual para `"+52 1 638-116-5691"` y `"(638)1165691"`; `normalizePhone("12345") === null`; `estimateWait(0,6) === 5`, `estimateWait(3,6) === 20`, `estimateWait(10,6) === 60`; `dailyCode(14) === "A-014"`.
- [ ] **Step 2:** Run `npm test -- lib` → FAIL.
- [ ] **Step 3:** Implementar los tres módulos.
- [ ] **Step 4:** Run `npm test -- lib` → PASS.
- [ ] **Step 5: Commit** `feat(lib): hora de Sonora, teléfono y espera estimada`.

### Task 4: API pública de la fila

**Files:**
- Create: `app/src/db/queue.ts`, `app/src/lib/crypto.ts` (solo `randomToken` y `sha256Hex` aquí)
- Modify: `app/src/routes/public.ts`
- Test: `app/test/queue-public.test.ts`

**Interfaces:**
- `randomToken(bytes = 32): string` (base64url), `sha256Hex(s: string): Promise<string>`.
- `rolloverAndPurge(db, today: string): Promise<void>` — marca `expired` lo de días anteriores en `waiting|called`; borra nombre y teléfono (`name='—', phone=''`) de filas con `day` de hace más de 7 días. Se llama al inicio de toda ruta de fila.
- `joinQueue(db, {name, party_size, phone, lang, source}, now): Promise<{id, code, token}>`; `queueStatus(db, token, now): Promise<{code,status,position,ahead,wait_min}|null>`; `cancelByToken(db, token): Promise<boolean>`; `todaysActive(db, day)` ordenado por `created_at`.
- Rutas: `POST /api/queue` → 201 `{code, token}`; 409 `{error:"queue_closed"}`; 409 `{error:"already_in_line", code}`; 400 `{error:"invalid", fields:[...]}`. `GET /api/queue/status?t=` → 200 o 404. `POST /api/queue/cancel` `{t}` → 200 `{ok:true}`.
- Validación: nombre 1–40 caracteres tras `trim`; `party_size` entero 1–20; teléfono válido con `normalizePhone` (obligatorio si `source='web'`); `lang` `es|en`.

- [ ] **Step 1: Write the failing test**: tres altas del mismo día dan `A-001..A-003`; el estado de la tercera da `position 3, ahead 2, wait_min 15` (mpp 6); misma persona con `"638 116 5691"` y luego `"+526381165691"` → 409 `already_in_line`; con `queue_open='0'` → 409 `queue_closed`; cancelar baja la posición de los de atrás; un `waiting` con `day` de ayer queda `expired` al siguiente `GET`; `party_size: 0` → 400 con `fields` incluyendo `party_size`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar. Posición = índice (1-based) entre `waiting|called` del día por `created_at`; `ahead = position-1`; `wait_min = estimateWait(ahead, mpp)`; para `called` devolver `wait_min: 0`. El código del día = conteo de filas del día + 1.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat(queue): alta, estado y cancelación de la fila`.

### Task 5: Autenticación del panel

**Files:**
- Modify: `app/src/lib/crypto.ts` (agregar hash de contraseña)
- Create: `app/src/db/auth.ts`, `app/src/routes/admin.ts`, `app/scripts/seed-admin.mjs`, `app/migrations/0003_seed_admin.sql` (generado, solo hash)
- Test: `app/test/auth.test.ts`

**Interfaces:**
- `hashPassword(pw: string, salt?: Uint8Array): Promise<{hash: string, salt: string, iterations: number}>`; `verifyPassword(pw, {hash,salt,iterations}): Promise<boolean>` (comparación en tiempo constante).
- `requireAdmin` middleware → `c.set('userId', id)` o 401 `{error:"unauthorized"}`.
- Rutas: `POST /api/admin/login {email,password}` → 200 + cookie; 401 `{error:"bad_credentials"}`; 429 `{error:"locked"}` tras 5 fallos por IP (`CF-Connecting-IP`) en 10 min, por 10 min. `POST /api/admin/logout`. `GET /api/admin/me` → `{email}`. `POST /api/admin/password {current,next}` → 200; 400 si `next` < 8 caracteres; 401 si `current` no coincide.
- Toda ruta `/api/admin/*` de escritura exige `content-type: application/json` (415 si no).
- `seed-admin.mjs`: lee `ADMIN_EMAIL` (por defecto `admin@candy.com`) y `ADMIN_PASSWORD` del entorno y escribe `0003_seed_admin.sql` con `INSERT OR REPLACE`.

- [ ] **Step 1: Write the failing test**: con un usuario de prueba insertado en el test (contraseña `prueba-segura-1`), login correcto devuelve cookie `cc_session` con `HttpOnly`, `Secure`, `SameSite=Strict`; `GET /api/admin/me` con cookie → email; sin cookie → 401; 5 logins malos y el sexto (aunque sea correcto) → 429; logout invalida la cookie; cambio de contraseña con `next: "corta"` → 400; con datos correctos → 200 y la contraseña nueva sirve.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar; sesiones guardan `sha256Hex(token)` y `expires_at` (12 h).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Generar `0003_seed_admin.sql` con `ADMIN_PASSWORD` del usuario en el entorno de la terminal; verificar con `grep` que el archivo no contiene la contraseña en claro.
- [ ] **Step 6: Commit** `feat(auth): sesión del panel con bloqueo y cambio de contraseña`.

### Task 6: Módulos compartidos del frontend

**Files:**
- Create: `app/public/css/app.css`, `app/public/js/i18n.js`, `app/public/js/api.js`, `app/public/js/format.js`, `app/public/js/whatsapp.js`, `app/public/js/banner.js`
- Test: `app/test/whatsapp.test.ts` (importa `../public/js/whatsapp.js`)

**Interfaces:**
- `t(key: string): string`, `getLang(): "es"|"en"`, `setLang(l)` (localStorage `cc_lang`, por defecto el idioma del navegador si empieza con `en`, si no `es`); `pick(obj, field)` → `obj[field+'_'+lang]` con respaldo al español.
- `money(n: number): string` → `"$1,234"`; `api.get(path)`, `api.post(path, body)`, `api.patch`, `api.del` → JSON o lanza `{status, body}`.
- `waLink(number: string, text: string): string`.
- `buildOrderMessage(order): string` con `order = { mode: "pickup"|"delivery", items: [{name, variant?, qty, price, note?}], customer: {name, phone}, pickup_time?, cake_date?, address?, references?, maps_url?, pay_with?: number, notes?, lang }`. Formato fijo:
  ```
  🧁 *Nuevo pedido — Candy Cake (demo)*
  Modo: Para llevar | A domicilio
  Cliente: <nombre> · <teléfono>
  Idioma del cliente: ES|EN

  • 2 × Chilaquiles (Con huevo) — $300
    Nota: sin cebolla
  ...
  Total: $<suma>
  [Recoger a las: <hora>] [Pastel para: <fecha y hora>]
  [Dirección: … / Referencias: … / Ubicación: …]
  Pago: efectivo[, paga con $<n> (cambio $<n-total>)]
  [Notas: …]
  ```
- `buildReservationMessage(r)` con `{name, phone, date, time, party, occasion?, notes?, lang}`; `buildTableReadyMessage(lang, code, name)` → ES "¡Hola <nombre>! Tu mesa en Candy Cake está lista 🎂 Muestra tu código <code> al llegar." / EN "Hi <name>! Your table at Candy Cake is ready 🎂 Show your code <code> when you arrive.".
- `app.css`: variables de la identidad, franja de demo, botones 44 px, foco visible, hoja inferior, chips; `banner.js` inserta la franja en ES/EN.

- [ ] **Step 1: Write the failing test**: `buildOrderMessage` con cliente "Pan & café ñ 🎂", 2 × 150 y 1 × 355 da `Total: $655` y, con `pay_with: 1000`, "cambio $345"; `decodeURIComponent` de la parte `text=` de `waLink("526381165691", msg)` devuelve exactamente `msg`; modo delivery incluye "Dirección:"; `buildTableReadyMessage("en","A-003","Ana")` contiene "Your table".
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar los módulos.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat(web): estilos, idioma y mensajes de WhatsApp`.

### Task 7: API del panel: fila, ajustes y menú

**Files:**
- Modify: `app/src/routes/admin.ts`, `app/src/db/queue.ts`, `app/src/db/menu.ts`
- Create: `app/src/lib/validate.ts`
- Test: `app/test/admin.test.ts`

**Interfaces:**
- `GET /api/admin/queue` → `{ open, minutes_per_party, entries: [{id, code, name, party_size, phone, lang, status, source, created_at, waited_min}] }` (del día; activos primero, luego cerrados de hoy).
- `POST /api/admin/queue {name, party_size}` → alta con `source:'staff'`, teléfono opcional.
- `PATCH /api/admin/queue/:id {status}` con transiciones permitidas: `waiting→called|seated|no_show|cancelled`, `called→seated|no_show|cancelled|called`, cerrados → sin cambio (200 con el estado actual, no error). Registra `called_at`/`seated_at`/`closed_at`.
- `GET|PUT /api/admin/settings` (claves del Task 1; `whatsapp_number` pasa por `normalizePhone`, 400 si inválido; `minutes_per_party` 1–60).
- `GET /api/admin/menu` (incluye ocultos), `POST /api/admin/items`, `PATCH /api/admin/items/:id`, `DELETE /api/admin/items/:id`; `POST|PATCH|DELETE /api/admin/categories[/:id]`.
- `validateItem(input): {ok:true, value} | {ok:false, fields: string[]}`: `name_es` 1–80, `price` entero ≥ 0 o `null`, `variants` arreglo de `{label_es (1–60), label_en?, price ≥ 0}` (máx. 12), `badge` del conjunto del Task 2 o `null`, `avail_days` subconjunto de `sun,mon,tue,wed,thu,fri,sat`, horas `HH:MM`.

- [ ] **Step 1: Write the failing test**: sin cookie → 401 en todas; `called` dos veces → 200 y un solo `called_at`; `seated` sobre un `seated` → 200 sin cambio; `waiting→seated` deja `ahead` de los demás en uno menos; `PATCH` item con `price: -5` → 400 `fields:["price"]`; `sold_out: true` hace que `/api/menu` lo devuelva con `sold_out: true`; `DELETE` de una categoría con items → 409 `{error:"category_not_empty"}`; `PUT settings {whatsapp_number:"638 116 5691"}` guarda `526381165691`; alta manual sin teléfono → 201.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `npm test` completo → PASS.
- [ ] **Step 5: Commit** `feat(admin): API de fila, ajustes y menú`.

### Task 8: Página del menú con bolsa y envío por WhatsApp

**Files:**
- Modify: `app/public/index.html`
- Create: `app/public/js/menu.js`, `app/public/js/cart.js`, `app/public/js/availability.js`
- Test: `app/test/cart.test.ts` (importa `cart.js` y `availability.js`)

**Interfaces:**
- `cart.js`: `loadCart(): CartLine[]`, `saveCart(lines)` (localStorage `cc_cart`), `addLine(lines, {itemId, name_es, name_en, variant_es?, variant_en?, price, qty, note?}): CartLine[]` (suma cantidad si coincide item, variante y nota), `setQty(lines, index, qty)` (qty 0 quita), `total(lines): number`, `hasCake(lines): boolean` (por `categorySlug === 'pasteles'`).
- `availability.js`: `availabilityLabel(item, lang): string|null` → p. ej. `"Disponible sáb y dom, 1–9 p.m."` / `"Available Sat & Sun, 1–9 p.m."`; `isAvailableNow(item, localNowResult): boolean`.
- Página: cabecera (logo, `hours_text`, accesos Fila / Reservar / Bolsa con contador), chips de categoría con scroll horizontal y resaltado de la categoría visible, buscador (sin acentos, mayúsculas indiferentes), selector ES/EN, tarjetas (foto si hay, badge, precio o "desde $", etiqueta de horario, "Agotado"), hoja de agregar (variante obligatoria si hay variantes, cantidad, nota), hoja de bolsa (líneas, total, modo Para llevar / A domicilio, campos del spec §7.2.2, fecha y hora del pastel si `hasCake`, aviso de 48 h, "¿con cuánto pagas?", notas, botón que abre `waLink(config.whatsapp_number, buildOrderMessage(...))` y luego ofrece vaciar la bolsa). Validar nombre, teléfono (`normalizePhone`), hora o dirección según modo antes de abrir WhatsApp, con mensajes junto al campo.

- [ ] **Step 1: Write the failing test**: `addLine` dos veces el mismo chilaquil con huevo da `qty 2`; con nota distinta da dos líneas; `total` correcto; `setQty(...,0)` quita; `hasCake` verdadero con un tres leches; `availabilityLabel` de hamburguesa en ES da `"Disponible sáb y dom, 1–9 p.m."`; `isAvailableNow` falso un martes 14:00 y verdadero un sábado 14:00.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar módulos y página.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat(web): menú digital con bolsa y pedido por WhatsApp`.

### Task 9: Reservación

**Files:**
- Create: `app/public/reservar.html`, `app/public/js/reservar.js`

**Interfaces:**
- Consumes: `buildReservationMessage`, `waLink`, `normalizePhone` (versión de navegador en `format.js`: misma regla que `src/lib/phone.ts`; agregar su caso al test de Task 6), `api.get('/api/config')`.
- Campos: nombre, teléfono, fecha (desde hoy, hora de Sonora), hora en pasos de 15 min de 13:00 a 21:00, personas (1–6, "7 a 10", "Más de 10"), ocasión (Ninguna, Cumpleaños, Aniversario, Familiar, Negocios, Otra), notas. Recuadro fijo: "Las mañanas son sin reservación. De 7:30 a.m. a 1:00 p.m. atendemos por orden de llegada → Únete a la fila virtual".

- [ ] **Step 1:** Agregar al test de Task 6 que `normalizePhone` de `format.js` coincide con la del Worker en los mismos casos; Run → FAIL; implementar; Run → PASS.
- [ ] **Step 2:** Construir la página y probar en `npm run dev`: enviar con campos vacíos muestra errores; con datos válidos abre `wa.me/526381165691` con el mensaje.
- [ ] **Step 3: Commit** `feat(web): reservación por WhatsApp`.

### Task 10: Fila virtual del cliente

**Files:**
- Create: `app/public/fila.html`, `app/public/fila/estado.html`, `app/public/js/fila.js`, `app/public/js/fila-estado.js`

**Interfaces:**
- Consumes: `POST /api/queue`, `GET /api/queue/status`, `POST /api/queue/cancel`, `GET /api/config`.
- `fila.html`: si existe `cc_queue_token` en localStorage y su estado es `waiting|called`, redirige a `/fila/estado?t=…`. Fila cerrada: mensaje con horario sugerido 7:30 a.m.–1:00 p.m. y enlace al menú. Formulario: nombre, personas (1–20), teléfono; errores del servidor mostrados por campo; `already_in_line` muestra "Ya tienes lugar <code>".
- `estado.html`: código grande, estado, lugar, grupos antes, espera; pastel de tres capas que se llena desde la base: `ahead ≥ 3` ninguna capa, `2` magenta, `1` + naranja, `called` + amarillo y el corazón late una vez (400 ms, `cubic-bezier(.22,1,.36,1)`; sin animación con `prefers-reduced-motion`). Consulta cada 10 s y en `visibilitychange`; deja de consultar en estados cerrados. Botones "Ver el menú mientras esperas" y "Cancelar mi lugar" (con confirmación dentro de la página, nunca `confirm()`).

- [ ] **Step 1:** Construir ambas páginas.
- [ ] **Step 2:** Probar en `npm run dev` con dos navegadores: anotar tres grupos, ver lugar 3 y espera 15; cancelar el primero y ver que el tercero baja a lugar 2 en ≤ 10 s.
- [ ] **Step 3: Commit** `feat(web): fila virtual con estado en vivo`.

### Task 11: Panel administrativo

**Files:**
- Create: `app/public/admin.html`, `app/public/css/admin.css`, `app/public/js/admin.js`, `app/public/js/admin-queue.js`, `app/public/js/admin-menu.js`, `app/public/js/admin-settings.js`

**Interfaces:**
- Consumes: todas las rutas `/api/admin/*` de Tasks 5 y 7; `buildTableReadyMessage`, `waLink`.
- Login (correo, contraseña, error y bloqueo). Tras entrar, pestañas Fila (por defecto), Menú, Ajustes; diseño para tablet (≥ 768 px) que también funciona en teléfono.
- Fila: tarjetas grandes en orden; cada una con código, nombre, personas, minutos esperando, estado y botones de un toque **Llamar** (PATCH `called` y abre `waLink(phone, buildTableReadyMessage(lang, code, name))`; si no hay teléfono, solo marca), **Sentar**, **No llegó**, **Quitar**. Botón "Agregar a la fila". Interruptor fila abierta/cerrada y campo minutos por grupo. Refresco cada 5 s sin perder el scroll.
- Menú: lista por categoría con interruptores rápidos de visible y agotado; formulario de edición (ES/EN, precio, variantes con agregar y quitar, badge, días y horas, imagen de una lista de las existentes); agregar y eliminar platillo (confirmación en página); editar y ordenar categorías (subir/bajar). Errores de `fields` junto al campo.
- Ajustes: WhatsApp destino, avisos de envío ES/EN, horario ES/EN, cambiar contraseña, cerrar sesión.

- [ ] **Step 1:** Construir el panel.
- [ ] **Step 2:** Probar en `npm run dev` a 1024 × 768: entrar, llamar a un grupo (se abre WhatsApp con el mensaje en su idioma), sentar, marcar un platillo como agotado y verlo agotado en `/`, cambiar un precio y verlo en `/`, intentar borrar una categoría con platillos y ver el aviso.
- [ ] **Step 3: Commit** `feat(admin): panel de fila, menú y ajustes`.

### Task 12: Verificación en navegador y publicación en Cloudflare

**Files:**
- Modify: `app/wrangler.jsonc` (`database_id` real)
- Create: `app/README.md` (cómo correr, probar, sembrar admin y publicar; sin contraseñas)

- [ ] **Step 1:** `npm test` completo → todo PASS.
- [ ] **Step 2:** Con `npm run dev`, recorrer en ancho 390 px: menú → agregar con variante → bolsa para llevar → WhatsApp; bolsa a domicilio con pastel (pide fecha); reservación; fila. En 1024 px: panel completo. Revisar tema y textos en EN.
- [ ] **Step 3:** El usuario corre `npx wrangler login` en su terminal. Verificar con `npx wrangler whoami`.
- [ ] **Step 4:** `npx wrangler d1 create candycake-demo-db`, poner el id en `wrangler.jsonc`, `npx wrangler d1 migrations apply candycake-demo-db --remote`.
- [ ] **Step 5:** `npx wrangler deploy`; abrir la URL `*.workers.dev`, confirmar `X-Robots-Tag`, franja de demo, menú, fila y entrada al panel.
- [ ] **Step 6: Commit** `chore: publicación en Cloudflare y README`.
