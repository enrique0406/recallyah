# Pendiente: texto legal en producción + despliegue de la web

> Estado al **14 de julio de 2026**, final del día. Esto es el repo **`recallyah`**
> (la web y el backend). El móvil vive en `recallyah-mono` — no confundir.

## Lo urgente, en una línea

El texto legal corregido **ya está pusheado** (`f537322` en `mejoras-fase-1-3`), pero
**NO está publicado**: recallyah.com sigue sirviendo un build viejo cuya política dice
*"No vendemos ni compartimos tus datos con terceros"*, lo cual es **falso** desde que el
asistente manda texto y audio a OpenAI. Falta un solo paso, y es en el dashboard de Vercel.

## Lo que se hizo hoy

- **`f537322`** (pusheado a `origin/mejoras-fase-1-3`): política y términos al día.
  - Asistente de IA: qué se envía a OpenAI, para qué, consentimiento y revocación.
  - Notificaciones: token de push, sólo para los avisos activados, se borra al cerrar sesión.
  - Pagos: Google Play / App Store, nunca vemos ni guardamos la tarjeta.
  - Términos: sección Plan Pro (renovación, cancelación, congelados).
  - Fecha 14 de julio de 2026; contacto único `recalliaofficial@gmail.com`.
  - Verificado en local: `tsc -b` OK, `vite build` OK, 18 tests verdes.
- Está construido **sobre el tip publicado** (`1c18a1d`), a propósito: no arrastra los
  25 commits locales sin pushear (facturación, IA, borrado de cuenta, Sentry, backups…).
- **Descartado a pedido:** el cambio de home (`/` → login). recallyah.com **se queda como
  está**, con el landing. La app web no se expone todavía.

## Lo que BLOQUEA la publicación (esto es lo primero de mañana)

Se pusheó `f537322` y se sondeó la URL pública durante ~5 minutos: **el bundle no cambió**
(sigue `index-DhHB5XbJ.js`). Conclusión: **Vercel no construye `mejoras-fase-1-3`**, o tiene
el auto-deploy apagado.

**Hay que entrar al dashboard de Vercel y mirar:**

1. **Settings → Git → Production Branch**: ¿qué rama es? Si no es `mejoras-fase-1-3`,
   ahí está la respuesta a por qué nada de lo pusheado llega al sitio.
2. **¿Auto-deploy encendido?** Si está apagado, hay que disparar el deploy a mano
   (Deployments → Redeploy) o desde la CLI (`npx vercel --prod`, hay que linkear el proyecto).
3. **Deployments**: mirar si el último build de producción falló y quedó pinneado uno viejo.

Prueba de que el deploy está viejo, no el código: el tip publicado **ya tiene `/waitlist`**
y el bundle vivo **no lo tiene**.

## URLs públicas (estado real, verificado con curl)

| URL | Estado |
|---|---|
| `https://www.recallyah.com/legal/privacidad` | ✅ existe · ❌ **texto VIEJO** (13 de junio… "no compartimos con terceros") |
| `https://www.recallyah.com/legal/terminos` | ✅ existe · ❌ texto viejo (9 de junio, sin Plan Pro) |
| `https://www.recallyah.com/borrar-cuenta` | ❌ **NO EXISTE** — cae al landing |

> Ojo con `recallyah.com` a secas: redirige (308) a `www.recallyah.com`.

**`/borrar-cuenta` es un problema aparte y serio:** Google Play (Data Safety) exige esa URL
pública, y hoy no responde. `DeleteAccountScreen` existe **sólo en los commits locales sin
pushear**. Mientras no se despliegue la rama completa, esa URL sigue rota. Por eso la política
publicada hoy **no** la enlaza (habría sido prometer un 404).

## Después, cuando se quiera exponer la app web (NO hecho)

El cambio de home no es sólo código; **si se activa sin tocar las variables, se rompe todo**:

- `VITE_WAITLIST_ONLY=true` (hoy) fuerza la base del API a `/api` → las funciones serverless
  de Vercel. Al apagarlo, la base pasa a `VITE_API_URL`, que según `frontend/DEPLOY-LANDING.md`
  está en `/api` — y en Vercel **sólo existe la función de whitelist**: la app entera cae.
- Para que funcione hace falta, todo junto:
  1. `VITE_API_URL` = backend público del VPS (absoluto, ej. `https://api.recallyah.com/api`).
  2. `CORS_ORIGIN` del backend incluyendo `https://www.recallyah.com`.
  3. Cookie de sesión en `SameSite=None; Secure` (pasa a ser cross-site).
- La waitlist **sobrevive** al cambio: el backend del VPS tiene su módulo `whitelist` completo
  (controller + Brevo + Prisma), así que `joinWhitelist` sigue funcionando, sólo que contra el
  VPS en vez de la función serverless. Requiere las `BREVO_*` puestas en el VPS.
- El código del cambio de home quedó escrito y probado, pero **no se publicó**: está en el
  commit local `47c36c0` de `mejoras-fase-1-3` (revertir/reusar según convenga).

## Deuda que quedó anotada

- **`mejoras-fase-1-3` local está diverguida del remoto**: el remoto ahora es `1c18a1d + f537322`
  y local tiene 25 commits sobre `1c18a1d`. Hay que **rebasar** local sobre el remoto antes de
  seguir empujando (`git rebase origin/mejoras-fase-1-3`). No se pierde nada, pero no lo ignores.
- **El texto legal sigue duplicado entre repos**: en `recallyah-mono` se unificó en
  `packages/core/src/legal.ts` (commit `513e37f`), pero la web de este repo tiene su copia en
  JSX (`frontend/src/features/legal/screens/*`). Se resuelve cuando la web entre al monorepo.
  Mientras tanto: **si cambia la política, hay que cambiarla en los dos lados**. La fecha de
  "última actualización" es el detector de drift.
- **`frontend/` de `recallyah-mono` es un fork viejo (10 de junio) y NO se despliega.** No lo
  mergees a producción: le faltan 126 archivos, incluidos el borrado de cuenta y la waitlist.
