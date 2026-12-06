# Diseño: menú digital, fila virtual y panel administrativo para Candy Cake (demo ViBE)

Fecha: 2026-12-06 · Estado: revisado, listo para aprobación

## 1. Intención

ViBE quiere mostrarle al dueño de Candy Cake (Puerto Peñasco, Sonora) una mejora funcional de su sitio que ataque lo que el estudio de esencia encontró: filas en las mañanas de fin de semana, una vitrina que solo ve quien entra, encargos y pedidos que dependen de mensajes sueltos de WhatsApp. La demo debe sentirse como parte de su marca (mismos colores, tipografías y tono que candycakepco.com) y funcionar de verdad, para que el dueño la pruebe en su teléfono y el personal en una tablet.

Contexto: estudio de esencia en `estudio-esencia/index.html` (publicado como artifact "Esencia Candy Cake") y el documento académico del ITSPP sobre fila virtual y panel del personal.

## 2. Metas

1. **Menú digital** con el menú real (precios en MXN tomados de candycakepco.com/menu.html y /pasteles.html), en español e inglés, con categorías, búsqueda, etiquetas (Signature, Favorito, Nuevo) y platillos agotados.
2. Desde el menú, el cliente arma una bolsa y la envía por **WhatsApp** en uno de dos modos: **para llevar** o **envío a domicilio**.
3. **Reservación** por WhatsApp, respetando la regla del negocio: reservaciones de 1:00 a 9:00 p.m.; las mañanas son por orden de llegada (y ahí se ofrece la fila).
4. **Fila virtual real**: el cliente se anota desde su teléfono y ve en vivo su lugar, los grupos antes que él y la espera estimada.
5. **Panel administrativo** con cuenta, para que el personal maneje la fila (llamar, sentar, quitar, agregar a quien llega sin teléfono) y edite el menú (precios, textos, visible, agotado, alta y baja de platillos).
6. Publicado en la cuenta de Cloudflare del usuario.

## 3. No metas (por ahora)

- Cobro en línea o con tarjeta.
- WhatsApp Business API o mensajes automáticos: todo WhatsApp se abre con enlaces `wa.me` y el humano presiona enviar.
- Guardar pedidos o reservaciones en el sistema: solo llegan al WhatsApp destino.
- Cálculo de costo de envío por zona, mapas o seguimiento del repartidor.
- Pantalla "tu turno" para TV, varias sucursales, reportes de ventas (fases posteriores del plan del estudio).
- Integrar el código dentro del sitio actual de candycakepco.com (se hace después, si el dueño acepta).

## 4. Anti-metas (fracaso aunque funcione)

- Que un cliente real crea que la demo es el sitio oficial y mande un pedido al teléfono de prueba.
- Que el panel sea más lento que la libreta en hora pico (más de dos toques por acción común).
- Que una edición del menú desde el panel rompa la página pública.
- Que la fila muestre una espera que el personal no puede sostener, sin forma de ajustarla.

## 5. Restricciones

- Plataforma: Cloudflare (cuenta del usuario), plan gratuito.
- WhatsApp destino de la demo: **+52 638 116 5691** (`526381165691` en `wa.me`), configurable desde el panel.
- Cuenta del panel: `admin@candy.com` con la contraseña de prueba que el usuario dio en la conversación. Se pasa como secreto al generar el seed (variable de entorno local, no versionada); en el repositorio solo queda el hash. Se puede cambiar desde Ajustes.
- Pago: solo efectivo (regla actual del negocio).
- Debe verse bien en teléfono (cliente) y en tablet horizontal o vertical (personal).
- Debe dejar claro que es una demo y no indexarse en buscadores.

## 6. Enfoques considerados

| Enfoque | Qué es | A favor | En contra |
|---|---|---|---|
| **A. Worker + D1 (elegido)** | Un Worker sirve los archivos estáticos y una API; datos en D1 (SQLite) | Un solo proyecto y un despliegue; plan gratuito; Cloudflare lo recomienda para proyectos nuevos | La fila se actualiza por consulta periódica, no al instante |
| B. Pages + Functions + D1 | Igual, separado en sitio estático y funciones | Equivalente | Dos piezas sin ventaja real aquí |
| C. Durable Objects + WebSockets | Fila en tiempo real | Actualización instantánea | Mucha más complejidad; 10 s de retraso no importan en un restaurante |

El usuario eligió **A**.

## 7. Diseño

### 7.1 Arquitectura

- Un Worker en TypeScript (`candycake-demo`) con:
  - **Archivos estáticos** servidos por el binding de assets: las páginas se hacen con **Next.js 16** (App Router, React) exportado como sitio estático (`output: "export"`) y el Worker sirve esa carpeta. *(Cambio pedido por el usuario el 2026-12-06, opción A: Next solo para las páginas; la API, D1 y la publicación no cambian. Sustituye a "HTML y JavaScript sin framework".)*
  - **API JSON** bajo `/api/*` con el enrutador Hono.
  - **D1** (`candycake-demo-db`) con migraciones SQL versionadas.
- URL inicial: `candycake-demo.<subdominio>.workers.dev`.
- Todas las respuestas llevan `X-Robots-Tag: noindex` y las páginas `<meta name="robots" content="noindex">`.

### 7.2 Páginas

**Franja de demo en todas las páginas del cliente:** "Demo de ViBE para Candy Cake · no es el sitio oficial · los pedidos llegan a un teléfono de prueba".

1. **`/` Menú**
   - Cabecera con logo, horario de hoy y tres accesos: Fila virtual, Reservar, Mi bolsa.
   - Chips de categorías fijos al hacer scroll; buscador; selector ES/EN (se recuerda en el navegador).
   - Tarjeta de platillo: nombre, descripción, precio (o "desde $"), etiqueta, horario si aplica (p. ej. hamburguesas solo sábado y domingo de 1 a 9 p.m.), estado agotado (sin botón de agregar).
   - *(Decisión del constructor)* Los horarios **solo se muestran**, no bloquean: los platillos guardan días y horas opcionales (`avail_days`, `avail_from`, `avail_to`) y, fuera de ese horario, la tarjeta dice "Disponible sáb y dom, 1–9 p.m." pero se puede agregar para una recogida posterior; el personal confirma por WhatsApp. Toda hora se calcula en la zona `America/Hermosillo` (Sonora no cambia de horario).
   - Variantes (p. ej. chilaquiles sencillos / con huevo / con arrachera...) se eligen en una hoja al agregar; con cantidad y nota ("sin cebolla").
   - Pasteles: categoría con tamaño Mediano (10–15 personas) o Grande (20–30), mensaje en el pastel opcional sin costo. Van en la misma bolsa. *(Decisión del constructor)* Si la bolsa tiene un pastel, el formulario pide **fecha y hora de recogida o entrega** (desde hoy, porque también venden pasteles ya hechos) y muestra el aviso "para eventos grandes, pide con 48 h"; la disponibilidad se confirma por WhatsApp.
   - Fotos: solo las 7 fotos de galería de su sitio, en los platillos que corresponden; el resto va sin foto.
2. **Bolsa y envío por WhatsApp** (hoja deslizable desde abajo)
   - Lista editable (cantidad, quitar), subtotal.
   - Modo: **Para llevar** (nombre, teléfono, hora de recogida) o **A domicilio** (nombre, teléfono, dirección, referencias, enlace de ubicación opcional; aviso "el costo de envío se confirma por WhatsApp").
   - Pago en efectivo con "¿con cuánto pagas?" opcional para el cambio. Notas.
   - Botón "Enviar pedido por WhatsApp" abre `wa.me/<número>?text=<mensaje>`. El mensaje va en español (lo lee el personal) e indica el idioma del cliente. Tras enviar, la bolsa ofrece vaciarse.
3. **`/reservar` Reservación**
   - Campos del formulario actual del sitio: nombre, fecha, hora (1:00–9:00 p.m. en pasos de 15 min), personas (1–6, 7 a 10, más de 10), ocasión, notas, teléfono.
   - Si el cliente busca una hora de la mañana, se le explica la regla y se le lleva a la fila.
   - Envío por WhatsApp con mensaje armado.
4. **`/fila` Fila virtual**
   - Si la fila está cerrada: mensaje con el horario y enlace al menú.
   - Anotarse: nombre, número de personas (1–20), teléfono de WhatsApp. Recibe un código corto (p. ej. `A-014`) y un token secreto que se guarda en el navegador; la URL de estado es `/fila/estado?t=<token>` para poder reabrirla.
   - Estado (consulta cada 10 s y al volver a la pestaña): lugar, grupos antes, espera estimada, estado (esperando, te estamos llamando, sentado, cancelado, no llegó). El pastel de tres capas se arma conforme avanza (microinteracción del estudio; sin animación con "reducir movimiento").
   - Botón "Cancelar mi lugar" y sugerencia "Mientras esperas, ve el menú" (la bolsa para llevar sigue disponible).
   - Espera estimada = grupos antes × minutos por grupo (valor ajustable en el panel, inicial 6). Se muestra redondeada a 5 minutos, nunca "0".
   - *(Decisión del constructor)* **Ciclo del día:** la fila solo cuenta lugares del día en curso (zona `America/Hermosillo`). Cerrar la fila solo impide nuevas altas; quien ya está sigue hasta que el personal lo atienda. Al primer uso de un día nuevo, los lugares del día anterior que sigan abiertos se marcan `expirado` (sin tarea programada). Abrir y cerrar es manual desde el panel; la página muestra el horario sugerido (7:30 a.m.–1:00 p.m.). Nombres y teléfonos de la fila se borran a los 7 días, en la misma limpieza.
5. **`/admin` Panel**
   - Inicio de sesión con correo y contraseña.
   - Pestaña **Fila** (vista por defecto, pensada para tablet): lista en orden de llegada con código, nombre, personas, minutos esperando y estado. Acciones de un toque: **Llamar** (marca "llamado" y abre WhatsApp al cliente con "¡Tu mesa en Candy Cake está lista!" en su idioma), **Sentar**, **No llegó**, **Quitar**. Botón "Agregar a la fila" para quien llega sin teléfono (solo nombre y personas). Interruptor fila abierta/cerrada y ajuste de minutos por grupo. Se refresca cada 5 s.
   - Pestaña **Menú**: por categoría; editar nombre y descripción (ES/EN), precio, variantes, etiqueta, horario, visible, agotado (interruptor rápido), orden; agregar y eliminar platillos; editar y ordenar categorías. Validación para no guardar platillos sin nombre o con precio negativo.
   - Pestaña **Ajustes**: número de WhatsApp destino, texto del aviso de envío, horario mostrado, **cambiar contraseña** (pide la actual), cerrar sesión.
   - *(Decisión del constructor)* Una sola cuenta de administrador en la demo; crear cuentas para el personal queda fuera.

### 7.3 Datos (D1)

- `categories(id, slug, name_es, name_en, note_es, note_en, sort, visible)`
- `items(id, category_id, name_es, name_en, desc_es, desc_en, price INTEGER NULL, variants TEXT JSON, badge TEXT NULL, avail_days TEXT NULL, avail_from TEXT NULL, avail_to TEXT NULL, image TEXT NULL, visible, sold_out, sort, updated_at)` — `variants` = `[{"label_es","label_en","price"}]`; precio nulo = "pregunta por precio".
- `queue(id, day, code, token_hash, name, party_size, phone, lang, status ['waiting'|'called'|'seated'|'cancelled'|'no_show'|'expired'], source ['web'|'staff'], created_at, called_at, seated_at, closed_at)`; `day` es la fecha local `YYYY-MM-DD`; el código reinicia cada día. Lugar = posición entre los `waiting` y `called` del día, por orden de llegada.
- `settings(key, value)`: `queue_open`, `minutes_per_party`, `whatsapp_number`, `delivery_note_es/en`, `hours_text_es/en`.
- `users(id, email, pass_hash, salt, iterations)`; `sessions(token_hash, user_id, expires_at)`; `login_attempts(ip, count, window_start)`.

Seed: el menú completo y los 11 pasteles se extraen una vez de candycakepco.com a JSON y se convierten en una migración SQL. Las traducciones al inglés las escribe el equipo (tono cálido, sin traducción literal).

### 7.4 API

Pública:
- `GET /api/menu` → categorías y platillos visibles.
- `GET /api/config` → número de WhatsApp, fila abierta, horarios, aviso de envío.
- `POST /api/queue` `{name, party_size, phone, lang}` → `{code, token}`. Un solo lugar activo por teléfono; rechaza si la fila está cerrada.
- `GET /api/queue/status?t=` → `{code, status, position, ahead, wait_min}`.
- `POST /api/queue/cancel` `{t}`.

Panel (cookie de sesión):
- `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`.
- `GET /api/admin/queue`, `POST /api/admin/queue`, `PATCH /api/admin/queue/:id` `{status}`.
- `GET|PUT /api/admin/settings`; `POST /api/admin/password` `{current, next}` (mínimo 8 caracteres).
- `GET|POST /api/admin/items`, `PATCH|DELETE /api/admin/items/:id`; lo mismo para `categories`.

### 7.5 Seguridad

- Contraseñas con PBKDF2-SHA256 (WebCrypto), sal aleatoria, 100 000 iteraciones.
- Sesión: token aleatorio de 32 bytes; en D1 solo su hash; cookie `HttpOnly; Secure; SameSite=Strict`, 12 h.
- 5 intentos fallidos por IP en 10 min bloquean el inicio de sesión 10 min.
- Rutas de escritura del panel exigen sesión y cabecera `Content-Type: application/json` (defensa básica contra CSRF junto con SameSite).
- Todo texto que viene de la base o del cliente se inserta con `textContent` o escapado, nunca como HTML.
- El token de la fila solo da acceso a ese lugar; se guarda hasheado.

### 7.6 Pruebas

- Unitarias (Vitest) para funciones puras: espera estimada, posición, armado de mensajes de WhatsApp, validación de entradas, hash de contraseña.
- Integración con `@cloudflare/vitest-pool-workers` contra D1 local: unirse a la fila, posición tras llamar y sentar, cancelar, sesión del panel, CRUD de platillos, bloqueo por intentos.
- Unitarias (Vitest) también para la lógica del cliente en `web/lib` (bolsa, horarios, mensajes, estrategia del service worker).
- Revisión en navegador con `wrangler dev` sirviendo el build de Next: flujo del cliente en ancho de teléfono, panel en ancho de tablet, e instalabilidad de las dos PWA.

### 7.7 Publicación

1. El usuario corre `npx wrangler login` (inicio de sesión que solo él puede aprobar).
2. Se crea la base D1, se aplican migraciones remotas, se despliega el Worker.
3. Se entrega la URL y se recomienda cambiar la contraseña de prueba antes de compartirla.

### 7.8 PWA (agregado 2026-12-06)

Todas las páginas son instalables como app:

- **Candy Cake** (clientes): manifiesto `/manifest.webmanifest`, `start_url` y `scope` `/`. Cubre menú, reservar y fila.
- **Candy Cake Staff** (personal): manifiesto `/admin.webmanifest`, `start_url` y `scope` `/admin`. Se instala aparte en la tablet o el celular del personal.
- Un solo service worker en `/` para las dos:
  - Páginas: red primero, copia guardada si no hay señal; sin copia, página "Sin conexión".
  - Archivos de `/_next/static/` e imágenes: caché primero.
  - `/api/menu` y `/api/config`: copia guardada al instante y se actualiza por detrás (el menú abre sin señal).
  - Todo lo demás de `/api/*` (fila, panel, sesión): siempre red, nunca caché.
- Íconos 192 y 512 px (también "maskable") y `apple-touch-icon`, con color de tema café `#4E2C20` y fondo crema `#FFF9F0`.
- La fila y el panel muestran un aviso claro cuando no hay conexión en lugar de datos viejos.

## 8. Lo que queda al constructor

- Estructura de carpetas, nombres internos y estilo de código.
- Detalle visual dentro de la identidad del estudio (paleta crema, café, magenta, naranja, amarillo; Poppins + Inter).
- Redacción exacta de los mensajes de WhatsApp y textos de interfaz, siguiendo el tono "cálido, juguetón y antojable".
- Cómo se extrae el menú del HTML del sitio, siempre que el resultado se revise contra el sitio.
