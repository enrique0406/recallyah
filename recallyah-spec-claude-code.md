# Recallyah — Especificación de trabajo pendiente para lanzamiento

> Instrucciones para Claude Code. Dos repos: `recallyah-mono` (móvil, React Native/Expo)
> y `recallyah` (backend NestJS/Prisma/MySQL + web React).
>
> Contexto: se va a lanzar en Google Play (cuenta personal, 12 testers) y App Store,
> con el plan Pro cobrando de verdad vía compras in-app. NO habrá Google login por ahora
> (por lo tanto tampoco Sign in with Apple). Se quiere dejar TODO el código listo antes
> de comprar las cuentas de desarrollador.
>
> ⚠️ Nota: el código de compras (Bloque D) no se podrá probar de verdad hasta tener las
> cuentas. Escribirlo completo, con tests unitarios donde se pueda, y dejar claramente
> marcado con TODOs lo que requiere verificación en sandbox.

---

## BLOQUE A — Arreglos críticos de estabilidad (backend, hacer primero)

### A1. Timeouts en TODAS las llamadas HTTP externas
El `fetch` de Node no tiene timeout. Agregar `AbortSignal.timeout(10_000)` en:
- OpenAI → `item-extractor.service.ts:187` (además revisar el reintento: que no duplique el tiempo colgado)
- Brevo → `brevo.service.ts:59` (esta llamada bloquea `POST /auth/forgot-password`)
- Turnstile → `turnstile.guard.ts:60`
- Google OAuth → `auth.service.ts:227` (aunque no se use aún, dejarlo protegido)

### A2. Script de backup de MySQL + rotación de logs
- Crear script de `mysqldump` diario (comprimido, con retención de al menos 14 días) y
  documentar el cron en `DEPLOY.md`. Ideal: copiar el dump fuera del VPS.
- Instalar y configurar `pm2-logrotate` (los logs actuales en `./logs/*.log` no rotan).

### A3. `GET /data` acotado ✅ HECHO — pero con **400 días, no 120**
- Filtrar completions por fecha. Hoy traía el historial completo sin límite.
- Agregar índice `(userId, order)` en la tabla `items` (el índice actual
  `(userId, archived, order)` no sirve para la query real → filesort).

> ⚠️ **Corrección al spec original.** Los 120 días **rompen la racha**: se calcula
> **en el cliente** a partir de estas filas, y el hito más largo es de **365 días**.
> Con 120, una racha de 200 días se vería como 120 y el hito de 365 no podría
> existir nunca. Los puntos no corrían peligro (salen de `pet.puntos`, persistido),
> pero la racha sí.
>
> Se implementó con **400 días**: cubre el hito de 365 con margen y aun así corta el
> crecimiento infinito (un usuario de 5 años ya no manda 5 años de historial en cada
> arranque). Ver la deuda **F4** para bajarlo de verdad.

### A4. Cron de notificaciones del gecko
En `gecko-notification.scheduler.ts:24-43`:
- Eliminar el N+1: una sola query que traiga la metadata de todos los usuarios
  (hoy hace 1 query por usuario para descartar a los que no están en franja).
- Procesar en lotes con concurrencia limitada (ej. p-limit con 5-10 concurrentes),
  no en serie.

### A5. Cap del gecko ANTES de construir contexto
En `notifications.service.ts:114-125`: el cap de 2 push diarios se evalúa DESPUÉS de
llamar a `build()` (6 queries + historial completo). Mover el chequeo del cap ANTES.
Es una línea, ahorra ~600 queries/día/usuario.

### A6. Validación de `existingTags`
En `extract.dto.ts:12`: agregar `@ArrayMaxSize(50)` y `@MaxLength(30, { each: true })`.
Hoy se inyecta crudo al prompt de OpenAI sin límite → riesgo de factura multiplicada.

### A7. Healthcheck real
En `health.controller.ts:9`: el healthcheck debe hacer un `SELECT 1` a MySQL. Hoy
devuelve 200 aunque la base esté caída.

### A8. Observabilidad mínima
- Integrar Sentry (o similar) en el backend con request-id.
- Logging estructurado de errores 4xx relevantes, no solo 5xx.

---

## BLOQUE B — Bloqueos de tienda (móvil)

### B1. Cambiar `USE_EXACT_ALARM` → `SCHEDULE_EXACT_ALARM`
En `apps/mobile/app.json`:
- Reemplazar el permiso (requiere rebuild del dev client, es permiso nativo).
- En Android 13+ viene denegado por defecto: chequear
  `AlarmManager.canScheduleExactAlarms()` y si es `false`, dirigir al usuario a
  `ACTION_REQUEST_SCHEDULE_EXACT_ALARM`.
- Crear pantalla/paso de onboarding que pida el permiso cuando el usuario crea su
  primer recordatorio, explicando por qué se necesita.
- Escuchar `ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED` para reprogramar
  alarmas si el usuario revoca y vuelve a conceder.

### B2. Consentimiento para IA de terceros (regla Apple 5.1.2(i)) ✅ HECHO (2026-07-13)

> Implementado tal cual: modal la primera vez que se toca el asistente
> (`AiConsentSheet`), switch en **Ajustes → PRIVACIDAD**, persistido en el
> **servidor** (`aiConsent` + `aiConsentAt` en `users`), y `AiConsentGuard`
> rechaza `POST /ai/extract` con 403 si no hay consentimiento. La Política de
> Privacidad del sitio ya nombra a OpenAI y explica qué se envía y cómo revocarlo.
> ⚠️ Las cuentas que YA existían quedan en `aiConsent = false`: el modal les va a
> aparecer la próxima vez que abran el asistente. Es lo correcto — nunca dieron
> ese consentimiento.

**Estrategia de divulgación:** la UI usa redacción genérica ("proveedor externo de
inteligencia artificial" / "Recallyah AI"); el nombre concreto (OpenAI) se declara
en la **Política de Privacidad** y en los formularios de privacidad de las tiendas.
Esto cumple la regla sin exponer la marca en la interfaz.

**Modal (la PRIMERA vez que el usuario toca el asistente de IA):**

- Título: `Antes de usar el asistente`
- Cuerpo:
  `Para crear tus hábitos con inteligencia artificial, lo que escribís o dictás se
  envía de forma segura a un proveedor externo de IA que lo procesa por nosotros.
  No se usa para publicidad ni se vende. Podés cambiar esto cuando querás en
  Ajustes. Más detalles en nuestra Política de Privacidad.`
- Link inline: `Política de Privacidad` (abre la política, donde OpenAI se nombra
  explícitamente).
- Botones: `Aceptar y continuar` (primario) / `Ahora no` (secundario).
- Si elige "Ahora no": el asistente queda deshabilitado, y al intentar usarlo se
  muestra un estado vacío con copy:
  `El asistente de IA está desactivado. Activalo en Ajustes cuando querás.`

**Toggle en Ajustes:**
- Sección "Privacidad" → switch: `Asistente de IA`
- Subtexto: `Permite enviar tu texto y voz a un proveedor externo de IA para crear
  hábitos automáticamente.`
- Al apagarlo: revoca el consentimiento de inmediato (no se envía nada más).

**Implementación:**
- Persistir la decisión en el **backend** (campo `aiConsent: boolean` +
  `aiConsentAt: DateTime?` en `users`), no solo local, para que sobreviva
  reinstalaciones y cambios de dispositivo.
- El backend debe **rechazar** las llamadas al endpoint de extracción si
  `aiConsent = false` (la validación no puede ser solo del cliente).

**Política de Privacidad (sitio web) — agregar sección:**
- Nombrar explícitamente a OpenAI como proveedor de procesamiento de IA.
- Qué se envía: texto ingresado y transcripciones/audio de voz del asistente.
- Para qué: exclusivamente para la extracción y creación de hábitos.
- Que el consentimiento es revocable en Ajustes.

**Mejora opcional (si da el tiempo):** usar el reconocimiento de voz del sistema
operativo (iOS/Android) en vez de mandar el audio a OpenAI. Así solo viaja el
*texto* transcrito → la declaración de tiendas pasa de "audio" a "texto"
(menos sensible) y se ahorra el costo de Whisper.

### B3. Privacy manifest de iOS
En `apps/mobile/app.json`, agregar `ios.privacyManifests` con las required reason APIs:
- `NSPrivacyAccessedAPICategoryUserDefaults` → reason `CA92.1`
- `NSPrivacyAccessedAPICategoryFileTimestamp` → reason `C617.1`
- `NSPrivacyAccessedAPICategorySystemBootTime` → reason `35F9.1`
- `NSPrivacyAccessedAPICategoryDiskSpace` → reason `E174.1`
Luego `npx expo prebuild --clean`. Nota: hay que copiar los reasons de las libs al
manifest propio (Apple no parsea bien los de dependencias estáticas).

### B4. Registro del push token ✅ CÓDIGO HECHO (2026-07-13) — falta credencial de FCM

> El circuito está cerrado del lado del código: `PushTokenSync` registra el token
> cuando hay sesión **y el permiso ya está concedido** (nunca pide en frío),
> `RemindersSync` lo registra apenas el usuario concede el permiso al poner su
> primer recordatorio, hay un switch **Avisos de Recallyah** en Ajustes que lo
> pide con contexto, y el logout hace `DELETE /push-tokens` **antes** de tirar el
> JWT. El backend ya tenía el endpoint y el cron.
>
> ⚠️ **Dos cosas de infraestructura sin las cuales NO llega un solo push:**
> 1. `npx eas init` — hoy `app.json` no tiene `extra.eas.projectId`, y sin él
>    `getExpoPushTokenAsync` no devuelve token (el código degrada limpio: avisa por
>    consola y sigue).
> 2. **Credenciales de FCM en EAS** (Android): hay que crear el proyecto de
>    Firebase y subir la credencial con `eas credentials`. Sin eso, Expo no tiene
>    por dónde entregar el push. En iOS lo mismo con APNs, pero eso ya depende de
>    la cuenta de Apple.
El backend tiene el cron y el servicio de push, pero el móvil NUNCA registra su token
(`push_tokens` está vacía). Implementar en el móvil:
- Pedir permiso de notificaciones (con contexto, no en frío al abrir la app).
- Obtener el token de Expo Push y enviarlo al backend (endpoint ya existe o crearlo).
- Re-registrar en cada arranque si cambió, y borrar al hacer logout.

### B5. Botón "reportar" en resultados de IA ✅ HECHO (2026-07-13)

> Para que hubiera algo que reportar, hubo que cambiar el flujo: la hoja del
> asistente creaba los items y se cerraba **sin mostrar nunca lo que la IA había
> devuelto**. Ahora, al terminar, muestra qué creó, con un botón **"Ver lo que
> creé"** y un **"Reportar este resultado"** (con campo opcional de motivo).
> El reporte va a `POST /ai/report` y se guarda en `ai_reports` con el input y el
> output — un reporte sin eso no se puede auditar. Ese endpoint a propósito NO
> exige `aiConsent`: quien revoca el consentimiento justo por un resultado feo
> tiene que poder reportarlo igual.

### B6. Página web de borrado de cuenta ✅ HECHO (2026-07-13)

> Ojo: la página **no existía** (lo que estaba hecho era el borrado *dentro* de la
> app, que no le sirve a Play). Nueva ruta pública `/borrar-cuenta`, fuera del
> gating de sesión, en `frontend/src/features/auth/screens/DeleteAccountScreen.tsx`.
> Pide correo + contraseña, inicia sesión y llama a `DELETE /auth/account` (que ya
> existía y borra en cascada). La verificación de identidad no es opcional: sin
> ella, cualquiera podría borrar la cuenta de otro escribiendo su correo.

---

## BLOQUE C — Escalabilidad (backend) ✅ HECHO (2026-07-13)

> Se hizo la versión "sin Redis" que el propio spec autorizaba, porque meter Redis
> hoy es infraestructura nueva para un problema que todavía no existe (un solo
> proceso, decenas de usuarios). Lo que SÍ se cerró es que el día del escalado no
> explote en silencio:
>
> - **La fuga de memoria del cap de IA está tapada** (purga diaria del Map).
> - **El cron ya no se puede duplicar**: si alguien pone `instances: 'max'` en PM2,
>   solo la instancia 0 corre los @Cron (`esInstanciaDeCron()`). Sin esto, cada
>   usuario recibiría el push del gecko una vez por proceso — el bug clásico que
>   aparece recién en producción y que nadie asocia con un cambio de config.
> - **El login ya no depende solo del límite por IP**: hay backoff exponencial por
>   CORREO (5 fallos → 2s, 4s, 8s… hasta 15 min), y el chequeo va ANTES de bcrypt,
>   así un ataque distribuido deja de ser un DoS de CPU barato. Verificado contra el
>   backend real. Se descartó Turnstile en el login: mete fricción y una dependencia
>   externa en el camino más caliente, y el backoff es invisible para el usuario
>   legítimo.
> - **Aviso de arranque si `TRUST_CF_HEADER` no está en true en producción** — el
>   fallo silencioso más caro del deploy (todo el tráfico del mundo contando como
>   una sola IP).
>
> Los tres contadores en memoria (rate limit, cuota de IA, backoff) quedan
> documentados en el código con el mismo cartel: aguantan `instances: 1`; el día que
> se escale, van a Redis los tres juntos.

### Estado original del bloque

### C1. Mover estado en memoria a Redis (o al menos dejarlo preparado)
Tres cosas viven en memoria del único proceso Node y rompen al escalar:
- Contador de cuota de IA (`ai-quota.guard.ts:27`) — además el Map nunca se purga
  (memory leak). Mínimo: purga diaria. Ideal: Redis.
- Rate limiter (`app.module.ts:32`) — storage en memoria, un restart borra contadores.
- El cron — con 2 instancias se duplica cada push. A mediano plazo: worker aparte.
Si Redis es mucho para ahora, al menos: arreglar la purga del Map y documentar la
limitación de `instances: 1`.

### C2. Endurecer login
- `POST /auth/login` no tiene Turnstile (registro y reset sí lo tienen). Agregar
  Turnstile al login, o backoff exponencial por email tras N intentos fallidos.
- Verificar en el deploy que `TRUST_CF_HEADER=true` si el API está detrás de
  Cloudflare (si no, el rate limiter ve la IP del proxy y todo el tráfico mundial
  cuenta como una sola IP). Agregar un warning en el arranque si está detrás de un
  proxy conocido y el flag está en false.

---

## BLOQUE D — Compras in-app (Pro de pago) ✅ ESCRITO (2026-07-13)

> **Decisión de producto (2026-07-13):** el plan gratis es un cupo **ÚNICO de 10
> elementos activos** — hábitos, rutinas y eventos de calendario salen de la misma
> bolsa (son la misma tabla). Bajó de 15 a 10. A quien ya tenga más de 10 **no se
> le quita nada**: conserva sus elementos y solo no puede crear otro. El
> congelamiento es exclusivo del downgrade Pro → Free.
>
> **Estado:** D0–D4 implementados. Lo que **sí se pudo verificar de punta a punta**
> (sin cuentas de tienda) es el congelamiento: 12 elementos → downgrade por el
> barrido real del cron → `isPro=false`, 10 activos + 2 congelados; el servidor
> devuelve **403** al completar o editar un congelado y al crear el #11; el
> intercambio por `POST /billing/plan/selection` descongela uno y congela otro; y
> volver a Pro descongela todo. Ahí apareció un bug real: `activatePro` prendía el
> Pro pero **no descongelaba** — arreglado y re-verificado.
>
> Lo que **no se puede probar hasta tener las cuentas** es la verificación de
> recibos y los webhooks: sin credenciales, los verificadores fallan explícitamente
> ("las compras no están configuradas") en vez de fingir que anduvo.
>
> ⚠️ **Dos agujeros marcados con `TODO(cuentas)` que NO pueden ir a producción sin
> cerrarse:**
> 1. `apple.verifier.ts` — falta validar la cadena `x5c` contra el Apple Root CA G3.
>    Hoy se verifica la firma con el certificado que viene en el propio JWS: alguien
>    con un certificado propio podría firmar un recibo falso y pasar.
> 2. `billing.controller.ts` (webhook de Google) — falta validar el token OIDC de
>    Pub/Sub. Hoy es idempotente y re-consulta a Google, así que el peor caso es una
>    consulta de más, pero es una puerta abierta.

### D0. Modelo de datos primero
Migración de Prisma:
- Tabla nueva `subscriptions`: `id`, `userId`, `platform` ('google'|'apple'),
  `productId`, `transactionId` (único), `purchaseToken`/`originalTransactionId`,
  `status` ('active'|'canceled'|'expired'|'grace_period'|'refunded'),
  `expiresAt`, `autoRenewing`, `createdAt`, `updatedAt`.
- Campo nuevo en `users`: `proSource: 'purchase' | 'grant' | null`.
  Migrar las cuentas actuales con `isPro = true` → `proSource = 'grant'`
  (para no romper cuentas de prueba al introducir suscripciones reales).

### D1. Cliente móvil (expo-iap)
- Instalar `expo-iap` (cubre Play Billing + StoreKit 2 con una API).
- Rehacer `ProUpgrade.tsx`:
  - Leer el producto `pro_monthly` de la tienda y mostrar **precio y período reales
    que devuelve la tienda** — NUNCA hardcodeados. Mientras las compras no estén
    activas, el copy debe decir "Pro" sin precio (nada de "$3.99/mes" sin cobrar).
  - Flujo: comprar → obtener recibo/token → enviarlo a `POST /billing/verify` →
    solo si el backend confirma, reflejar Pro en la UI.
  - Botón **"Restaurar compras"** (obligatorio por Apple 3.1.1).
  - Links visibles a Términos y Política de Privacidad en la pantalla de compra.
  - Manejar estados: compra pendiente, cancelada por el usuario, error de red,
    recibo inválido.

### D2. Backend — verificación de recibos
- `POST /billing/verify`: recibe `{ platform, receipt/purchaseToken }`, lo valida
  contra el servidor de la tienda:
  - Google: Google Play Developer API (`purchases.subscriptionsv2.get`).
  - Apple: App Store Server API (verificar el JWS de la transacción).
- Solo tras validación exitosa: crear/actualizar fila en `subscriptions` y poner
  `isPro = true`, `proSource = 'purchase'`. **NUNCA confiar en el cliente.**
- Idempotencia: el mismo `transactionId` no debe crear filas duplicadas.

### D3. Backend — webhooks de ciclo de vida
- Apple: App Store Server Notifications V2 (endpoint que recibe y verifica el JWS).
- Google: Real-time Developer Notifications vía Pub/Sub (endpoint receptor).
- Manejar: renovación, cancelación, expiración, reembolso, grace period, revocación.
  Sin esto, quien cancela sigue siendo Pro para siempre.
- Job diario (cron) que ponga `isPro = false` cuando `expiresAt` ya pasó y el status
  no es activo (red de seguridad por si un webhook se pierde).

### D4. Política de downgrade Pro → Free (DECISIÓN TOMADA)
**Conservar todo, congelar el exceso.** (Nota: bloquear solo la creación NO sirve,
porque los hábitos son editables — un usuario pagaría un mes, crearía muchos hábitos
y los reciclaría editándolos para siempre.)

- Al bajar a Free estando sobre el límite de hábitos del plan Free:
  - El usuario ELIGE cuáles hábitos quedan **activos** (hasta el límite Free),
    mediante una pantalla de selección. Si no elige en un plazo (ej. 7 días),
    se auto-seleccionan los de uso más reciente.
  - Los demás quedan **congelados**: visibles en la lista (con indicador de
    candado), conservan TODO su historial, puntos y racha acumulada, pero:
    - NO se pueden completar.
    - NO se pueden editar.
    - NO generan recordatorios ni notificaciones.
  - NUNCA se borra ni se pierde ningún dato.
- Un hábito congelado se puede **eliminar** (si el usuario quiere liberar espacio)
  o **intercambiar**: congelar uno activo para descongelar otro (opcional, v2).
- Al volver a Pro: todo se descongela automáticamente tal cual estaba.
- Los hábitos activos SÍ se pueden crear/editar normalmente dentro del límite Free.
- La cuota diaria de IA pasa inmediatamente a la del plan Free.
- TODAS las validaciones (completar, editar, crear sobre hábitos congelados/límite)
  deben estar en el **backend**, no solo en la UI, para que no se puedan esquivar
  por API.
- Implementación sugerida: campo `frozen: boolean` (o `frozenAt: DateTime?`) en
  `items`, y un guard/validación central que aplique el estado según el plan
  vigente del usuario.

### D5. TODOs que quedan pendientes de las cuentas
Marcar en el código con `// TODO(cuentas):`
- IDs reales de producto en las consolas (`pro_monthly`).
- Credenciales: service account de Google Play Developer API, y las keys de
  App Store Server API (Issuer ID, Key ID, .p8).
- Configurar el topic de Pub/Sub (Google) y la URL de notificaciones (Apple).
- Prueba end-to-end en track interno de Play y TestFlight/sandbox.

---

## BLOQUE E — Declaraciones y material de tienda (no es código, pero prepararlo)

- Data Safety (Play) y App Privacy (Apple): declarar email (recolectado),
  contenido del usuario y voz (**recolectado Y compartido con terceros → OpenAI**),
  push tokens (recolectado). ⚠️ Olvidar marcar "compartido" con OpenAI es causa de
  suspensión, no solo rechazo.
- Actualizar la Política de Privacidad del sitio web para reflejar el envío a OpenAI
  y el consentimiento revocable.
- Preparar cuenta demo para el revisor de Apple: con datos precargados y Pro activo
  (usar `proSource = 'grant'`).
- Confirmar `targetSdkVersion` = API 35 en el build de EAS (y planificar API 36
  antes del 31-ago-2026).

## BLOQUE F — Deuda menor

- **F1.** `catalog.ts` duplicado entre web y móvil: unificar o hacer que el test de drift
  cubra también la copia del móvil.
- **F2.** `gecko-general.png` es copia byte a byte de `lagarto-1.png`: reemplazar por el
  asset real.
- **F3.** ✅ HECHO (2026-07-13). El backend tenía CERO tests; ahora tiene **23**, y
  cubren exactamente lo que cuesta plata:
  · `billing.service.spec.ts` — que solo se dé Pro si lo confirma la TIENDA, que el
    mismo recibo no duplique filas, que un reembolso corte el Pro aunque la fecha de
    vencimiento sea futura, que **quien cancela siga siendo Pro hasta que vence**
    (confundir "canceló" con "se venció" es sacarle el Pro a alguien que pagó), y que
    el cron NO le apague el Pro a las cuentas regaladas (`proSource='grant'`).
  · `plan.service.spec.ts` — el congelamiento del downgrade: que se congele el exceso
    y solo el exceso, que se conserven los de uso más reciente, que la selección
    respete el tope y no deje tocar items de otro usuario, y que **volver a Pro
    descongele** (el bug real que apareció verificando en device).
  Corren con `npm test`. No hay tests HTTP end-to-end: eso pide una DB de prueba.

### F4. Mover el cálculo de la racha al SERVIDOR — **antes del mes 12 post-lanzamiento**

**Deadline real, no aspiracional.** Hoy la racha se calcula **en el cliente**, a partir
de las completions que vienen en `GET /data`. Eso es lo que obliga a mandar una ventana
de **400 días** (ver A3): el hito más largo es de 365, y el cliente no puede calcular
una racha que no ve.

Mientras nadie tenga 400 días de historia, la ventana no aprieta. **El problema aparece
solo cuando los primeros usuarios cumplan un año.** Ahí, cada arranque de la app va a
seguir arrastrando el máximo de la ventana, para siempre — y la ventana ya no se puede
bajar sin romperles la racha a los usuarios más valiosos, que son justo los que llevan
más tiempo.

**Qué hay que hacer:**
- El backend calcula la racha por hábito (ya tiene la lógica: `currentStreak` en
  `metrics/domain/metrics.ts`, y el motor de notificaciones la usa con el historial
  completo) y la manda **ya resuelta** en el snapshot.
- Con eso, el cliente deja de necesitar historia larga y la ventana de `GET /data` puede
  bajar a lo que la UI realmente **dibuja** (heatmap de 14 días, calendario del mes) →
  **~120 días**, que era la intención original del spec.
- Ojo: hoy la lógica de racha está **duplicada** (cliente y servidor). Este cambio la
  deja en un solo lado, que además es el lado que no se puede falsear desde el cliente.

**Por qué antes del mes 12:** después es una migración con usuarios que ya dependen del
comportamiento viejo. Antes, es un cambio de payload que nadie nota.

---

## BLOQUE G — Plan de builds y pruebas (entorno: Windows + Android + iPhone, SIN Mac)

**Contexto del entorno:** el desarrollo es en Windows. Hay dispositivos Android y un
iPhone físico. NO hay Mac. Esto NO es un bloqueo: EAS Build compila iOS en la nube
(la Mac la pone Expo), y TestFlight instala en el iPhone sin necesidad de Mac ni Xcode.

### G1. Android (disponible YA, sin comprar nada)
- Ya existe un APK de pruebas de EAS. Toda la validación previa a las cuentas se hace
  en Android: permiso de alarma exacta (B1), modal de consentimiento (B2), registro
  del push token (B4), flujos generales.
- ⚠️ Los cambios B1 y B3 son **nativos**: requieren rebuild
  (`npx expo prebuild --clean` + nuevo build de EAS). El APK actual no los incluye.
  Hacer B1 y B3 juntos para pagar un solo rebuild.
- ⚠️ Para Google Play (track de testers y producción) se necesita **AAB, no APK**:
  en `eas.json`, el profile de producción debe usar `"buildType": "app-bundle"`.
  El APK queda solo para distribución directa a testers fuera de Play.

### G2. iOS (bloqueado hasta comprar Apple Developer — $99/año)
- En iOS NO existe el equivalente al APK libre: todo binario para iPhone real debe
  ir firmado con certificados de una cuenta de Apple Developer. Sin cuenta, no hay
  forma de probar en el iPhone.
- Sin Mac, la ruta es 100% nube:
  1. Comprar Apple Developer y crear el App ID.
  2. `eas build --platform ios` desde Windows — EAS gestiona certificados y
     provisioning profiles automáticamente (aceptar que EAS los administre).
  3. `eas submit --platform ios` sube el build a App Store Connect.
  4. Instalar en el iPhone vía **TestFlight** (app gratuita de Apple).
- El **privacy manifest (B3) solo se puede verificar de verdad** en este paso: si
  está mal, App Store Connect rechaza el upload con error ITMS-91053. Dejar B3
  implementado según la especificación y validarlo en el primer submit.
- Las **compras de sandbox de Apple (Bloque D)** también se prueban únicamente vía
  TestFlight, con un Sandbox Apple ID creado en App Store Connect.

### G3. Orden de validación resultante
1. Todo el código se desarrolla y prueba en **Android** primero (no requiere comprar
   nada; las compras de Play se prueban recién con la cuenta de Play y un build en
   track interno).
2. Al comprar las cuentas: **Play primero** si se quiere arrancar el reloj de los
   12 testers × 14 días cuanto antes (ese plazo no se puede acelerar).
3. **Apple Developer** al momento de integrar iOS: primer build + submit valida el
   privacy manifest, y TestFlight habilita la prueba en el iPhone físico y el
   sandbox de compras.

---

## Orden de ejecución sugerido

1. **Bloque A** completo (medio día — evita desastres).
2. **Bloque B** (1-2 días — desbloquea las tiendas).
3. **Bloque D0-D4** (varios días — se escribe completo, se prueba lo que se pueda
   con mocks, y los `TODO(cuentas)` quedan listos para cuando existan las cuentas).
4. **Bloques C, E, F** en paralelo o después.

Cuando las cuentas de desarrollador existan: crear productos en las consolas,
llenar credenciales, subir build a track interno / TestFlight, y hacer la ronda de
pruebas de sandbox del Bloque D.
