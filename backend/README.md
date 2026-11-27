# Automotriz Lomelí — servidor (lomeli-api)

Un solo programa (Worker de Cloudflare) sirve **el sitio y el servidor** en la misma dirección.
Hoy corre **solo en tu computadora**. No está publicado.

- **D1** (base de datos): usuarios del panel (administrador / empleado), inventario, citas, venta de autos, prospectos y solicitudes de crédito.
- **R2** (fotos): fotos de los autos (`/fotos/...`) y fotos que mandan los clientes en "Vender mi auto" (solo se ven con sesión del panel).

## Cómo arrancarlo (local)

La primera vez (instala y carga los 24 autos, sus fotos y el usuario del panel):

```
cd backend && npm install && npm run seed
```

Después, cada vez:

```
cd backend && npm run dev
```

Abre **http://127.0.0.1:8788**. (También: en Claude, `preview_start` con el nombre `lomeli-local`.)

- **Panel administrativo: http://127.0.0.1:8788/panel** (también la liga "Acceso administrativo" del pie de página). Tiene Inicio (contadores), Autos, Citas, Venta de autos, Prospectos, Solicitudes de crédito y (solo administradores) Usuarios. Archivos en `panel/` (HTML, CSS y JS sin compilar). Ya no hay ventana de administración dentro del sitio (se quitó `admin.js`).
- Usuario principal del panel (administrador): está en **`backend/.dev.vars`** (`ADMIN_USER` / `ADMIN_PASSWORD`). `npm run seed` lo deja siempre como administrador activo. Ese archivo no se sube a git. Si lo borras, `npm run seed` crea otra contraseña.
- Los datos locales viven en `backend/.wrangler/state`. Para empezar de cero: borra esa carpeta y corre `npm run seed`.
- `npm run seed:reset` vuelve a cargar el inventario de `data.js` (borra los cambios del panel).
- El puerto es 8788 porque el 8787 lo usa PYCC-Chat.

## Qué ya funciona
| Parte | Cómo |
|---|---|
| Acceso al panel (`/panel`) | Solo usuario + contraseña, revisados en el servidor (PBKDF2). Sesión con cookie HttpOnly de 12 h, "Cerrar sesión", y 5 intentos fallidos = espera de 15 min. Ya no hay contraseña ni usuarios dentro de `admin.js`. |
| Usuarios (admin aprueba) | En la pantalla de entrar, **«¿No tienes cuenta? Pide acceso»** (nombre, usuario, contraseña de 8+ y teléfono opcional) crea el usuario **pendiente**; no entra hasta que un administrador lo acepta. Pendientes y bloqueados ven un aviso claro al intentar entrar. Tipos: **administrador** y **empleado** (el empleado usa todo el panel menos Usuarios). En **Administración → Usuarios** (con globito de solicitudes, también en «Para atender hoy»): pestañas Pendientes / Activos / Bloqueados; Aceptar, Rechazar, Bloquear/Activar, Hacer admin/Quitar admin, Contraseña, Eliminar y «Agregar usuario» (entra de inmediato). Nadie se puede bloquear, eliminar ni quitar lo de admin a sí mismo, y siempre queda un administrador activo. Bloquear o eliminar cierra sus sesiones al momento. API: `POST /api/admin/pedir-acceso` (pública, trampa + 5 cada 10 min por IP) y `/api/admin/usuarios` (solo administradores, 403 para empleados). Migración `0002_usuarios.sql`. |
| Inventario | `GET /api/vehicles` (público). El panel agrega, edita, separa, oculta, marca vendido y elimina en el servidor; hasta 8 fotos (se reducen antes de subir) que se guardan en R2. Para volver a los 24 autos de `data.js`: `npm run seed:reset`. |
| Citas `CITA-0001` | Se guardan en el servidor; las horas ocupadas por cualquier cliente se bloquean; el cliente puede cancelar la suya desde Mi cuenta. |
| Venta de autos `VTA-0001` | Datos + hasta 6 fotos (fotos privadas, solo el panel). |
| Prospectos `CRE-0001` y solicitudes `SOL-0001` | Se guardan en el servidor; el panel cambia estado (la solicitud guarda historial) y elimina. |
| Anti-spam | Campo trampa invisible + máximo 5 envíos por tipo cada 10 min por IP. |
| Folios | Los da el servidor (consecutivos). |

El cliente guarda una copia en su navegador para ver sus citas, solicitudes y ventas en Mi cuenta.

**Sin servidor** (doble clic en el archivo o GitHub Pages) el sitio sigue igual que antes: todo en el navegador. Solo el panel no abre (dice que necesita el servidor).
La dirección del servidor se cambia en un solo lugar: `API_BASE` al inicio de `common.js` (vacío = mismo sitio).

## Sigue igual (fuera de este cambio)
Cuentas de cliente con código (simulado), Google/Facebook, favoritos y alertas: siguen solo en el navegador. Los documentos de la solicitud de crédito no se suben (solo se guardan los datos del formulario).

## Qué falta para publicarlo
1. Cuenta de Cloudflare a nombre de Lomelí y dominio.
2. Crear la base y el bucket reales: `npx wrangler d1 create lomeli` (poner su `database_id` en `wrangler.toml`) y `npx wrangler r2 bucket create lomeli-fotos`.
3. Subir la base: `npx wrangler d1 migrations apply lomeli --remote`, cargar autos, fotos y usuario con contraseña nueva y fuerte (el script `seed.mjs` hoy es solo local; hay que pasarle `--remote`).
4. `npx wrangler deploy` y apuntar el dominio al Worker. Si el sitio se queda en GitHub Pages, poner la dirección del Worker en `API_BASE` y el dominio del sitio en `ALLOWED_ORIGIN`.
5. Aviso al equipo cuando llega una cita/solicitud (correo o WhatsApp), respaldo de la base y limpieza de fotos huérfanas (fotos subidas en una edición que se canceló).
6. Correo y SMS reales para las cuentas de cliente, y subida segura de documentos del crédito.

`schema.sql` es el borrador viejo para Supabase; la base que se usa es `migrations/` (`0001_init.sql` y `0002_usuarios.sql`).

## Avisos por correo y WhatsApp (src/avisos.js)
Cada cita, solicitud, prospecto o venta de auto avisa al equipo. La solicitud de crédito además le llega al cliente con su cotización en PDF (y al equipo, la copia completa en PDF); la cita le llega al cliente como confirmación. Sin llaves no se manda nada (el log dice «apagado»).
Poner con `npx wrangler secret put NOMBRE`:
- Correo (Resend, dominio verificado): `RESEND_API_KEY`, `MAIL_FROM` (ej. `Automotriz Lomelí <avisos@automotrizlomeli.com.mx>`), `MAIL_TEAM` (correos del equipo, separados por coma).
- WhatsApp (Cloud API de Meta, cobra por mensaje): `WA_TOKEN`, `WA_PHONE_ID`, `WA_TEAM` (números de 10 dígitos, por coma), plantillas aprobadas: `WA_TPL_EQUIPO_PDF` y `WA_TPL_CLIENTE_PDF` (encabezado documento + cuerpo con {{1}} nombre, {{2}} folio, {{3}} detalle), `WA_TPL_EQUIPO` y `WA_TPL_CLIENTE_CITA` (solo cuerpo con las mismas 3 variables). `WA_LANG` opcional (es_MX).
