# Recallyah — Qué falta para lanzar

> Escrito el **2026-07-12**. Cubre los DOS repos: `recallyah-mono` (móvil) y
> `recallyah` (backend + web).
>
> Objetivo asumido: **lanzar a bastantes usuarios, en Google Play y App Store, con
> la suscripción Pro cobrando de verdad, sin que el backend se caiga.**
>
> Todo lo de acá está **verificado contra el código y contra las políticas vigentes
> de las tiendas** (julio 2026), no es de memoria. Cada punto dice dónde está el
> problema.

---

## TL;DR — el orden en que hay que hacerlo

| # | Qué | Por qué ahora | Repo |
|---|---|---|---|
| 1 | **`USE_EXACT_ALARM` → `SCHEDULE_EXACT_ALARM`** | Google Play **no te deja publicar**. Bloqueo duro. | móvil |
| 2 | **Timeouts en las llamadas HTTP externas** | Es lo que más probablemente te tire el servidor en producción. 4 líneas. | backend |
| 3 | **Compra real (Play Billing + Apple IAP)** | Obligatorio en ambas tiendas. Y hoy el botón dice "$3.99/mes" y activa gratis → **rechazo seguro**. | ambos |
| 4 | **Consentimiento explícito para mandar datos a OpenAI** | Regla nueva de Apple (5.1.2(i), nov-2025). Rechazo. | móvil |
| 5 | **`GET /data` no puede traer TODO el historial** | Con miles de usuarios es el endpoint que revienta. | backend |
| 6 | **El cron horario recorre TODOS los usuarios en serie** | A las 8am se te para el API. | backend |
| 7 | **Privacy manifest de iOS** | App Store Connect **rechaza el upload** sin esto. | móvil |
| 8 | **Página web de borrado de cuenta** | Sin ella, el formulario de Data Safety de Play no valida. | web |
| 9 | **Decidir cuenta Play: personal vs. organización** | Personal = 12 testers × 14 días = **3-4 semanas** de espera. Define el timeline. | — |

---

# PARTE 1 — Lo que hace que te RECHACEN

## 1.1 🔴 `USE_EXACT_ALARM` — bloquea la publicación en Play

**Dónde:** `apps/mobile/app.json` → `expo.android.permissions`.

Lo agregamos para arreglar el bug del OPPO (las alarmas inexactas se diferían ~3 días
en ColorOS). Funciona, pero la política de Google es explícita:

> "REQUEST the auto granted version of the permission, `USE_EXACT_ALARM`, **only if
> your app's core functionality is of alarm or calendar**."
> — [Permissions and APIs that Access Sensitive Information](https://support.google.com/googleplay/android-developer/answer/9888170)

**Recallyah es una app de hábitos, no un despertador ni un calendario.** No califica.
No es un warning: es un bloqueo de publicación.

**La solución correcta (y no rompe nada):** cambiar a **`SCHEDULE_EXACT_ALARM`**.

|  | `USE_EXACT_ALARM` (hoy) | `SCHEDULE_EXACT_ALARM` (lo correcto) |
|---|---|---|
| Concesión | Automática | **El usuario la concede** una vez |
| Play | Solo apps de alarma/calendario | Sin restricción de política |
| Comportamiento | `setExactAndAllowWhileIdle` | **Idéntico**, una vez concedida |

Trabajo:
1. Cambiar el permiso en `app.json` (+ rebuild del dev client, es permiso nativo).
2. En Android 13+ viene **denegada por defecto**: hay que chequear
   `AlarmManager.canScheduleExactAlarms()` y, si es `false`, mandar al usuario a
   `ACTION_REQUEST_SCHEDULE_EXACT_ALARM` (Ajustes → "Alarmas y recordatorios").
   → **Onboarding nuevo:** una pantalla que lo pida cuando crea su primer recordatorio.
3. Escuchar `ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED` para reprogramar
   si el usuario la revoca.

**Bonus:** esto además arregla de raíz el problema de ColorOS, porque el usuario
concede el permiso explícitamente.

## 1.2 🔴 El botón "Pro $3.99/mes" que activa gratis

**Dónde:** `apps/mobile/src/features/config/ProUpgrade.tsx` (el precio) y
`POST /auth/pro` (activa `isPro = true` sin cobrar).

Mostrar un precio que no se cobra es **rechazo en las dos tiendas** — no por la regla
de pagos (que se dispara al cobrar), sino por engaño:

- **Apple 2.3.1 / 3.1.2**: *"Apps that attempt to trick users into purchasing a
  subscription under false pretenses… will be removed."*
- **Google — Deceptive Behavior**: obliga a *"clearly and accurately inform users about
  the terms and pricing"*.

**Dos caminos, y hay que elegir uno antes de cualquier submit:**

- **A — Lanzar sin cobrar (rápido, cero riesgo):** sacar el precio del copy y
  presentarlo como *"Pro — gratis durante la beta"*. Se puede hacer en 10 minutos.
- **B — Cobrar de verdad:** implementar las compras (ver **PARTE 2**). Es lo que
  pediste, y es obligatorio si vas a monetizar.

> Se puede lanzar con **A** y migrar a **B** después, pero cuidado: los usuarios que
> tengan Pro gratis hay que decidir si lo conservan (grandfathering) o si se les pide
> pagar. Definilo antes, no después.

## 1.3 🔴 Consentimiento para mandar datos a OpenAI (regla NUEVA de Apple)

Apple actualizó las guidelines el **13 de noviembre de 2025**:

> **5.1.2(i):** *"you must clearly disclose where personal data will be shared with
> third parties, **including with third-party AI**, and **obtain explicit permission**
> before doing so."*
> — [Apple, nov-2025](https://developer.apple.com/news/?id=ey6d8onl)

Recallyah manda **la voz y el texto del usuario a OpenAI**. Eso puede contener datos
personales (nombres, rutinas médicas, notas privadas). Hoy no pedimos permiso: el
asistente manda y listo.

**Lo mínimo que hay que construir:**
- Un modal la **primera vez** que se toca el asistente: *"Para crear hábitos con IA, tu
  texto o tu voz se envían a OpenAI. ¿Aceptás?"* → Aceptar / Cancelar.
- Persistir la respuesta, y un **toggle en Ajustes para revocarlo**.
- Reflejarlo en la política de privacidad y en las declaraciones de privacidad de
  ambas tiendas (**"compartido con terceros"**, no solo "recolectado").

No es opcional ni cosmético: es rechazo directo.

## 1.4 🔴 Privacy manifest de iOS (bloquea el UPLOAD, ni llega a revisión)

Desde el 1-mayo-2024, todo binario de iOS necesita `PrivacyInfo.xcprivacy` con las
"required reason APIs". **Sin esto, App Store Connect rechaza el archivo al subirlo**
(error ITMS-91053), ni siquiera llega a un revisor humano.

**Expo NO lo genera solo.** Hay que declararlo en `app.json` (`ios.privacyManifests`) y
correr `npx expo prebuild --clean`. Hoy `apps/mobile/app.json` **no lo tiene**.

Los que casi seguro aplican (React Native + Expo los usan por dentro):

| API | Reason | Por qué |
|---|---|---|
| `UserDefaults` | `CA92.1` | AsyncStorage / expo-secure-store |
| `FileTimestamp` | `C617.1` | expo-file-system, expo-image |
| `SystemBootTime` | `35F9.1` | RN core |
| `DiskSpace` | `E174.1` | expo-file-system |

> Ojo con lo que dice la doc de Expo: Apple no parsea bien los manifests de las
> dependencias estáticas, así que **hay que copiar los reasons de las libs al manifest
> propio**. → [Expo — Privacy manifests](https://docs.expo.dev/guides/apple-privacy/)

## 1.5 🟡 Sign in with Apple (solo si agregamos Google login)

Regla **4.8**: si ofrecés login con Google, **estás obligado a ofrecer también Sign in
with Apple** en iOS. Tener email+contraseña propio NO alcanza — la excepción exige que
uses *exclusivamente* tu propio sistema, y agregar Google rompe esa exclusividad.

**Dos opciones:**
- Agregar `expo-apple-authentication` + capability + verificación del `identityToken` en
  el backend (trabajo real, ~1 día).
- **No poner Google login en iOS** (solo en Android). Es válido y evita la regla entera.

Decidilo **antes** de implementar Google login, porque cambia el presupuesto.

## 1.6 🟡 Borrado de cuenta: falta el link WEB

Google pide **dos** cosas, no una:
1. Borrado **dentro de la app** → ✅ ya lo tenemos (Ajustes → Eliminar cuenta).
2. **Una URL pública** donde se pueda pedir el borrado **sin instalar la app** → ❌ **falta**.

Sin el punto 2, el formulario de Data Safety de Play **no valida**. Es una página
simple: `https://recallyah.com/borrar-cuenta`, con instrucciones o un formulario.

## 1.7 🟡 Declaraciones de privacidad (las dos tiendas)

Hay que llenar **Data Safety** (Play) y **App Privacy** (Apple) declarando, como mínimo:

| Dato | Recolectado | **Compartido con terceros** |
|---|---|---|
| Email | Sí | No |
| Hábitos, rutinas, notas (contenido del usuario) | Sí | **Sí → OpenAI** |
| Voz / audio | Sí | **Sí → OpenAI** |
| Push tokens (identificadores) | Sí | No |

> ⚠️ Declarar mal esto —típicamente **olvidarse de marcar "compartido"** para lo que va
> a OpenAI— no es un rechazo: es una **suspensión** bajo la política de datos de usuario.
> Es de los errores más caros que se pueden cometer acá.

También: **cuenta demo para el revisor** (Apple 2.1(a), obligatoria si hay login), con
datos precargados **y Pro activo**, o el revisor no puede evaluar las features de pago.

## 1.8 🟡 Target API level (deadline: 31 de agosto de 2026)

Hoy Play exige **API 35** (Android 15). **Desde el 31-ago-2026 exige API 36** (Android
16) para publicar o actualizar. Expo SDK 56 ya lo soporta: hay que confirmar el
`targetSdkVersion` en el build de EAS antes de esa fecha o pedir extensión.

## 1.9 🟢 Riesgo bajo, pero barato de cubrir

Google tiene una política de **contenido generado por IA** que exige un botón de
reportar/marcar contenido ofensivo. Recallyah probablemente cae **fuera de alcance**
(la política excluye *"productivity apps that use AI to improve an existing feature"*),
pero el margen es discutible. **Agregar un "reportar" en el resultado de la IA cuesta
casi nada y elimina el riesgo.**

---

# PARTE 2 — Implementar la compra (obligatorio)

Las dos tiendas **obligan** a usar su sistema de pagos para suscripciones digitales:
[Apple 3.1.1](https://developer.apple.com/app-store/review/guidelines/) y
[Google Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738).
Se llevan **15-30%**. No hay forma de esquivarlo (los links de pago externo solo están
permitidos en la storefront de EE.UU. y están en litigio: no es plan principal).

## 2.1 Qué hay que construir

**Cuentas y productos (David, fuera del código):**
- Google Play Console (**25 USD**, pago único) → crear la suscripción `pro_monthly`.
- Apple Developer Program (**99 USD/año**) → crear la auto-renewable subscription, y
  **firmar los Paid Applications Agreement** (sin eso no aparecen los productos).

**Cliente (`apps/mobile`):**
- `expo-iap` (mantenido por Expo, cubre Play Billing + StoreKit 2 con una sola API).
- La hoja de Pro pasa a: leer el producto de la tienda → mostrar **precio y período
  reales que devuelve la tienda** (nunca hardcodeados) → comprar → mandar el recibo al
  backend.
- **Botón "Restaurar compras"** — Apple lo exige explícitamente (3.1.1).
- Links visibles a **Términos** y **Privacidad** en la pantalla de compra (obligatorio).

**Backend (`recallyah`):**
- `POST /billing/verify` — recibe el recibo/token, lo **valida contra el servidor de la
  tienda** (Google Play Developer API / App Store Server API) y recién ahí pone
  `isPro = true`. **Nunca confiar en el cliente.**
- Guardar `platform`, `transactionId`, `expiresAt`, `autoRenewing` en la DB (tabla nueva
  `subscriptions`).
- **Webhooks/notificaciones de servidor** (Apple Server Notifications V2 + Google RTDN
  vía Pub/Sub) para enterarse de renovaciones, cancelaciones, reembolsos y expiraciones.
  Sin esto, alguien cancela y **sigue siendo Pro para siempre**.
- Un job que baje a `isPro = false` cuando `expiresAt` pasó.

**Migración de los que ya tienen Pro gratis:** hoy `isPro` es un booleano suelto. Al
introducir suscripciones reales hay que decidir qué pasa con las cuentas que lo tengan
activado a mano (hoy: la tuya). Recomiendo un campo `proSource: 'purchase' | 'grant'`
para poder distinguirlos y no romper cuentas de prueba.

## 2.2 Lo que NO se puede probar sin las cuentas

Las compras **no funcionan en el dev client**: Play Billing exige un build firmado
subido a un track de prueba (interno vale), y Apple exige TestFlight o el sandbox de
StoreKit. O sea: **primero las cuentas de desarrollador, después el código de compras**,
o vas a escribir a ciegas.

---

# PARTE 3 — Que no se caiga con usuarios reales

> Auditoría del backend. El código está **bien construido** (arquitectura hexagonal,
> aislamiento por usuario sólido, sin SQL crudo, helmet + CORS + validación + bcrypt 12
> rondas + anti-enumeración). **Lo que rompe no es la seguridad: es que todo asume un
> solo proceso y ningún endpoint tiene techo.**

## 3.1 🔴 Sin timeouts en NINGUNA llamada HTTP externa

**El fallo más probable en producción.** El `fetch` de Node **no tiene timeout por
defecto**. Si OpenAI, Brevo, Turnstile o Google se degradan (no hace falta que se
caigan: alcanza con que tarden), las peticiones quedan colgadas ocupando el único
proceso Node.

| Servicio | Dónde | Consecuencia |
|---|---|---|
| OpenAI | `item-extractor.service.ts:187` | Cuelga hasta que nginx corta a los 60s. Y hace **1 reintento** → hasta 2 requests colgados. |
| Brevo | `brevo.service.ts:59` | **`POST /auth/forgot-password` se cuelga con él** (esa llamada es bloqueante). |
| Turnstile | `turnstile.guard.ts:60` | Falla **cerrado**: si Cloudflare tiene un hipo, **nadie puede registrarse**. |
| Google OAuth | `auth.service.ts:227` | Idem. |

**Arreglo: una línea cada uno** — `AbortSignal.timeout(10_000)`. Es el punto 1 de la
lista y el de mejor relación beneficio/esfuerzo de todo el documento.

## 3.2 🔴 `GET /data` trae TODO el historial, en cada arranque de la app

`prisma-completion.repository.ts:55` → `findMany({ where: { userId } })`: **todas las
completions, de siempre, sin filtro de fecha ni límite**. Tu cuenta de prueba ya tiene
~950. Un usuario de un año con 3 hábitos diarios pasa las 1.000; uno intenso llega a
10.000 → **~1 MB de JSON en cada carga de app**, con el costo de DB y de serialización
en el event loop.

Además el índice `(userId, archived, order)` de `items` **no sirve** para la query que
hace (`where userId, order by order`) → **filesort en cada `GET /data`**.

**Arreglo:** filtrar completions por fecha (ej.: últimos 120 días — que es todo lo que
la UI muestra) y agregar un índice `(userId, order)` en `items`.

## 3.3 🔴 El cron horario recorre TODOS los usuarios, en serie, dentro del API

`gecko-notification.scheduler.ts:24-43`:

```ts
const userIds = await this.repo.allUserIds();     // TODOS, sin filtro
for (const userId of userIds) {                   // secuencial
  const meta = await this.repo.getUserMeta(userId);  // ← 1 query POR USUARIO (N+1)
  await this.service.runSlotForUser(...);            // + 6 queries + 2 HTTP push
}
```

Con 5.000 usuarios son **5.001 queries por hora** solo para descartar a los que no están
en franja. Y peor: como el timezone por defecto es Costa Rica, **casi todos caen en la
misma ejecución** → a las 8:00 el mismo proceso que atiende el tráfico se pone a hacer
miles de queries y cientos de llamadas HTTP de push **en serie**. La app se siente caída.

**Arreglo:** una sola query con `select` de la metadata (mata el N+1), procesar en lotes
con concurrencia limitada, y a mediano plazo **sacar el cron a un worker aparte** (hoy
está forzado a `instances: 1` **precisamente para que el cron no se duplique**, y eso es
lo que impide escalar horizontalmente).

## 3.4 🔴 El polling del gecko reconstruye todo el contexto cada 3 minutos

`notifications.service.ts:114-125`: si no hay nada pendiente y la hora cae en una franja
(5 horas al día), **cada poll** dispara un `build()` completo (6 queries + historial
entero de completions) — **incluso cuando el cap de 2 push diarios ya está agotado**,
porque el cap se evalúa *después* de construir el contexto.

Son ~600 queries por día por usuario **de puro polling inútil**.

**Arreglo (una línea):** chequear el cap **antes** de llamar a `build()`.

## 3.5 🟡 Un solo proceso, y el estado vive en su memoria

`ecosystem.config.js:18` → `instances: 1, exec_mode: 'fork'`. **Un único proceso Node
para todo el tráfico.** No se puede escalar horizontalmente sin antes arreglar tres
cosas que viven en memoria:

| Estado | Problema |
|---|---|
| **Contador de cuota de IA** (`ai-quota.guard.ts:27`) | Un `pm2 restart` **regala cuota infinita de OpenAI a todo el mundo**. Y el `Map` **nunca se purga** → crece para siempre (contribuye al `max_memory_restart: 400M`). |
| **Rate limiter** (`app.module.ts:32`) | Storage en memoria: un restart **borra los contadores** (una fuerza bruta sobrevive a cualquier reload). Con 2 instancias, el límite real se duplica. |
| **El cron** | Con 2 instancias, **cada usuario recibe el push dos veces**. |

Para "varios cientos" aguanta. Para "miles" hay que mover cuota y throttler a **Redis** y
el cron a un worker — eso es lo que desbloquea `instances: 'max'`.

## 3.6 🟡 Fuerza bruta en login: protegido por IP, pero es un DoS de CPU

`/auth/*` tiene 10 req/60s por IP + Turnstile en registro y reset — **pero `POST /auth/login` NO tiene Turnstile**, solo el límite por IP. No hay bloqueo por cuenta ni backoff por email.

Y ojo con esto: bcrypt está en **12 rondas** (~250 ms de CPU por intento). Con un solo
proceso Node, **10 logins/segundo desde varias IPs son un DoS de CPU efectivo**.

**Y una trampa silenciosa:** `TRUST_CF_HEADER` viene en `false`. Si el API queda detrás
de Cloudflare y **no se prende el flag**, el rate limiter ve la IP del *proxy* → **todo
el tráfico del mundo cuenta como una sola IP** → 200 req/min para todo el planeta. Está
documentado en `DEPLOY.md:141`, pero es un paso manual, fácil de olvidar, y el fallo es
catastrófico y **silencioso**.

## 3.7 🟡 `existingTags` sin límite → factura de OpenAI multiplicada

`extract.dto.ts:12`: el array de tags no tiene `ArrayMaxSize` ni `MaxLength` por
elemento, y se inyecta crudo en el prompt. Con el body limit de 100 KB, un cliente puede
mandar ~25.000 tokens de input por request. Con el plan Pro (100/día) eso es **la factura
de OpenAI multiplicada por ~50**.

**Arreglo:** `@ArrayMaxSize(50)` + `@MaxLength(30, { each: true })`.

## 3.8 🟡 Estás volando a ciegas: no hay observabilidad

- **No hay Sentry, ni logging estructurado, ni request-id, ni métricas de latencia.**
- El filtro global **solo loguea los 5xx**, sin contexto. Si el 20% de las peticiones
  falla, **nadie se entera**.
- **El healthcheck no toca la base de datos** (`health.controller.ts:9`): con MySQL
  caído, `/api/health` sigue devolviendo 200 → tu monitor de uptime **no ve la caída**.
- **Los logs no rotan** (PM2 escribe a `./logs/*.log` y `pm2-logrotate` no está) → llenan
  el disco del VPS.
- **NO HAY BACKUPS DE LA BASE DE DATOS.** `DEPLOY.md` lo pone como un checkbox, pero no
  hay script, ni cron, ni nada. **Esto es lo primero que haría antes de tener usuarios
  reales**: un `mysqldump` diario a otro lado. Perder la base es perder el producto.
- **Las migraciones no son automáticas** en el arranque de PM2 → riesgo de correr código
  nuevo contra un schema viejo.

## 3.9 🟢 Lo que ya está bien (para no tocarlo)

Helmet + HSTS, CORS estricto en prod, body limit 100 KB, `ValidationPipe` con whitelist,
fail-fast si falta un secret, aislamiento por usuario en **todos** los repos (sin IDOR),
bcrypt 12, `tokenVersion` para revocar sesiones, cookies httpOnly, anti-enumeración en
`forgot-password`, limpieza de push tokens muertos, cascadas de borrado correctas.
**Y los secretos nunca estuvieron en git** (verificado contra toda la historia).

---

# PARTE 4 — Funcionalidad que falta

| Qué | Estado | Nota |
|---|---|---|
| **Compras** | ❌ No existe | Ver PARTE 2. Obligatorio. |
| **Push del gecko** | ❌ Humo | El backend tiene el cron y el servicio, pero **el móvil nunca registra su token** (`push_tokens` está vacía). Las notificaciones se mandan al vacío. |
| **Google login** | ❌ Falta | Los wrappers del cliente existen. **Ojo con Sign in with Apple (1.5).** |
| **Escrituras offline** | ❌ No hay cola | Si se corta la red, la mutación se pierde. La app es local-first para *leer*, no para *escribir*. |
| **Tests / CI** | ❌ Cero en backend | Ni un test. El web tiene 24. |
| **`catalog.ts` duplicado** | ⚠️ Deuda | Copiado entre web y móvil; el test que detecta drift **no ve la copia del móvil**. |
| **`gecko-general.png`** | ⚠️ Placeholder | Copia byte a byte de `lagarto-1.png`. |

---

# PARTE 5 — Timeline: lo que define cuándo podés lanzar

**La decisión más importante es la cuenta de Google Play**, y hay que tomarla ya:

- **Cuenta PERSONAL** (creada después de nov-2023): antes de poder publicar en
  producción necesitás **12 testers que hayan estado inscritos 14 días consecutivos**, y
  recién ahí aplicás a producción (+ revisión adicional).
  → **3-4 semanas mínimo**, y no se puede acelerar con plata.
  [Fuente](https://support.google.com/googleplay/android-developer/answer/14151465)
- **Cuenta de ORGANIZACIÓN**: **exenta** de ese requisito. Necesita un número **D-U-N-S**
  y verificación (lleva su tiempo, pero corre en paralelo).

**Apple**: 99 USD/año, sin requisito de testers. La revisión tarda días.

> Si el objetivo es lanzar pronto: **sacá el D-U-N-S y abrí cuenta de organización esta
> semana**, o empezá YA a juntar los 12 testers, porque el reloj de los 14 días corre
> aunque el código esté listo.

---

# Plan para mañana (orden sugerido)

**Bloque 1 — lo barato que evita el desastre (medio día)**
1. Timeouts en las 4 llamadas HTTP externas del backend.
2. Chequear el cap del gecko **antes** de `build()` (una línea).
3. `ArrayMaxSize` en `existingTags`.
4. Healthcheck con `SELECT 1`.
5. **Script de backup de MySQL** + `pm2-logrotate`.

**Bloque 2 — lo que bloquea la tienda (1-2 días)**
6. `USE_EXACT_ALARM` → `SCHEDULE_EXACT_ALARM` + pantalla de permiso (necesita rebuild).
7. Sacar el precio del copy de Pro (hasta que las compras estén listas).
8. Modal de consentimiento de OpenAI + toggle en Ajustes.
9. `ios.privacyManifests` en `app.json`.

**Bloque 3 — carga (1-2 días)**
10. `GET /data`: completions acotadas por fecha + índice `(userId, order)`.
11. Cron: matar el N+1 y procesar en lotes.

**Bloque 4 — la compra (varios días, depende de las cuentas)**
12. Cuentas de desarrollador → productos en las consolas → `expo-iap` → validación de
    recibos en el backend → webhooks de renovación/cancelación.

**En paralelo, sin código:** decidir personal vs. organización en Play, sacar el D-U-N-S
si va organización, y juntar los 12 testers si va personal.
