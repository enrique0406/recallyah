# Recallyah — Pendientes para revisar a futuro

> Checklist de cosas que NO bloquean el lanzamiento pero que hay que retomar.
> Organizado por CUÁNDO revisar cada una. Actualizado: 2026-07-13.

---

## 🔜 AHORA (esta semana, mientras Claude Code hace el Bloque B)

- [x] ~~**Cuenta de Sentry**~~ — hecha y verificada: los 5xx llegan con contexto
      de request. A8 cerrado.
- [x] ~~**Cuenta de Backblaze B2**~~ — hecha y verificada: un dump real llegó al
      bucket. A2 cerrado. Las credenciales viven en el `.env` del servidor.
- [x] ~~**Confirmar el estado de A1, A6 y pm2-logrotate**~~ — los tres están
      hechos: timeouts en las 4 llamadas externas, `@ArrayMaxSize(50)` +
      `@MaxLength(30)` en `existingTags`, y `pm2-logrotate` configurado.
- [x] ~~**Decidir el límite del plan Free**~~ — DECIDIDO (2026-07-13): cupo
      **ÚNICO de 10 elementos activos** (hábitos + rutinas + eventos). Bajó de 15.
      Los archivados no cuentan. Quien ya tenga más de 10 los conserva y solo no
      puede crear otro.
- [ ] **Cerrar los dos `TODO(cuentas)` de seguridad de compras** antes de
      producción: validar la cadena `x5c` de Apple contra el Root CA G3, y el
      token OIDC de Pub/Sub en el webhook de Google. Sin eso, un recibo falso
      firmado por un tercero podría pasar.
- [ ] **Cerrar `POST /auth/pro`** (activación self-serve sin cobro). Hoy cualquiera
      con sesión se autoregala Pro. Tiene que quedar detrás de una flag de admin
      cuando las compras estén vivas — si no, nadie paga nunca.
- [x] ~~**Aplicar la migración `add_ai_consent_and_reports`**~~ — aplicada y
      verificada en local (2026-07-13): `prisma migrate status` sin drift, y el
      circuito completo probado contra el backend real (403 sin consentimiento →
      PATCH → extract OK → reporte guardado → revocar → 403 de nuevo).
      ⚠️ Falta correrla **en el VPS** el día del deploy (`npx prisma migrate deploy`;
      las migraciones no corren solas en el arranque de PM2).
- [ ] **`npx eas init`** en `apps/mobile` — escribe `extra.eas.projectId` en
      `app.json`. Sin ese id no hay token de push posible (B4).
- [ ] **Credenciales de FCM para el push de Android** — crear el proyecto de
      Firebase y subirlas con `eas credentials`. El código ya registra el token,
      pero Expo no tiene por dónde entregar el push hasta que esto exista.

## 📦 CUANDO SE COMPREN LAS CUENTAS DE DESARROLLADOR

- [ ] **Google Play ($25 único):** crear suscripción `pro_monthly`, subir AAB al
      track interno, e inscribir a los 12 testers **el mismo día** — el reloj de
      los 14 días corre desde ahí y no se puede acelerar.
- [ ] **Apple Developer ($99/año):** firmar el Paid Applications Agreement
      (sin eso los productos no aparecen), crear la suscripción, y hacer el
      primer `eas submit` — ese upload es la prueba de fuego del privacy
      manifest (si falla: error ITMS-91053).
- [ ] **Cerrar los `TODO(cuentas):`** del código: IDs de producto, service
      account de Google Play Developer API, keys de App Store Server API,
      Pub/Sub (RTDN) y URL de notificaciones de Apple.
- [ ] **Probar compras en sandbox** (track interno de Play + TestFlight con
      Sandbox Apple ID): compra, restauración, cancelación, y que el webhook
      baje el Pro. Esperar una ronda de bugs — se escribió sin poder probarse.
- [ ] **Cuenta demo para el revisor de Apple** con datos precargados y Pro
      activo (`proSource = 'grant'`).
- [ ] **Formularios Data Safety (Play) y App Privacy (Apple):** marcar contenido
      de usuario y voz como "compartido con terceros" (OpenAI). Declararlo mal
      es suspensión, no rechazo.

## 📅 CON FECHA FIJA

- [ ] **Antes del 31-ago-2026:** subir `targetSdkVersion` a **API 36**
      (Android 16) en el build de EAS. Expo SDK 56 ya lo soporta.
- [ ] **~Julio 2027 (renovación anual):** Apple Developer $99/año.

## 📈 CUANDO CREZCAN LOS USUARIOS (revisar cada 2–3 meses post-lanzamiento)

- [ ] **La racha y los 400 días** ⭐ — hoy la racha se calcula en el cliente con
      el historial que llega, y `GET /data` manda 400 días para no romper rachas
      largas. **Antes del mes ~12 post-lanzamiento** (cuando alguien pueda
      acercarse a 400 días de racha): migrar la racha a un contador guardado en
      el servidor (estilo Duolingo: `rachaActual`, `ultimaActividad`). Eso
      permite rachas infinitas Y bajar la ventana a 120 días.
- [ ] **Tamaño de la base de datos** — vigilar el crecimiento de `completions`
      (es la tabla que crece sin freno: usuarios × hábitos × días). Cuando pese:
      evaluar archivado/agregación de completions viejas (ej. resumir >1 año en
      totales mensuales). Señal de alerta: los dumps de backup tardando mucho o
      el disco del VPS >70%.
- [ ] **Redis para cuota de IA y rate limiter (Bloque C1)** — hoy viven en
      memoria del único proceso: un restart regala cuota infinita de OpenAI y
      borra los contadores. Aguanta cientos de usuarios; para miles, mover a
      Redis.
- [ ] **Sacar el cron a un worker aparte** — es lo que desbloquea escalar a más
      de 1 instancia (`instances: 'max'` en PM2). Hoy con 2 instancias cada
      push llegaría duplicado.
- [x] ~~**Turnstile o backoff en `POST /auth/login`**~~ (C2) — HECHO (2026-07-13):
      backoff exponencial por CORREO (5 fallos → 2s, 4s, 8s… hasta 15 min), chequeado
      ANTES de bcrypt. Verificado contra el backend real, incluido que el dueño
      legítimo se destraba apenas acierta la contraseña.
- [ ] **Factura de OpenAI** — cuando crezca: evaluar pasar la voz al
      reconocimiento del sistema operativo (ahorra Whisper) y, más adelante,
      modelo propio en servidor (eliminaría el consentimiento de terceros).

## 🔧 AL HACER DEPLOY A PRODUCCIÓN (checklist de un solo uso)

- [ ] **`TRUST_CF_HEADER=true`** si el API queda detrás de Cloudflare — si se
      olvida, el rate limiter ve la IP del proxy y TODO el tráfico mundial
      cuenta como una sola IP (fallo silencioso y catastrófico).
- [ ] **Instalar `rclone` en el VPS** — el script de backup lo usa para subir el
      dump a Backblaze. Sin él, el dump se hace pero nunca sale del servidor.
- [ ] **El cron del backup tiene que cargar el `.env`** — cron corre con un
      entorno pelado: no hereda las variables de la shell. Sin eso, el script
      arranca sin credenciales de Backblaze y falla en silencio.
- [ ] **Rotar la llave de Backblaze el día del deploy** — la actual se usó en
      desarrollo; crear una Application Key limpia, restringida al bucket, y
      poner esa en el `.env` del servidor.
- [ ] Verificar que Sentry reciba un error de prueba en producción.
- [ ] Verificar que el backup diario corra en producción y llegue a Backblaze.
- [ ] Confirmar que las migraciones de Prisma corran en el deploy (hoy no son
      automáticas en el arranque de PM2).
- [ ] Monitor de uptime apuntando a `/api/health` (que ya toca la DB).

## 🧹 DEUDA MENOR (cuando haya un rato)

- [x] ~~`catalog.ts` duplicado entre web y móvil~~ — el test de drift ahora SÍ ve la
      copia del móvil (`catalog-mobile-sync.test.ts` en el web). Ojo: solo compara si
      los dos repos están clonados uno al lado del otro; en un CI que solo clona el
      web, el test se marca como *skipped* (a propósito, y avisando). El arreglo de
      fondo —un solo catálogo— exige unificar los repos.
- [ ] ⬅️ **NECESITO EL ASSET:** `gecko-general.png` sigue siendo copia byte a byte de
      `lagarto1.png` (verificado por md5). Es el ícono de las notificaciones del
      gecko. No lo puedo arreglar yo: hace falta el PNG real.
- [x] ~~Tests del backend (hoy: cero)~~ — HECHO (2026-07-13): 23 tests unitarios sobre
      lo que cuesta plata (verificación de recibos, ciclo de vida de la suscripción y
      congelamiento del downgrade). Corren con `npm test` en `backend/`.
- [ ] Escrituras offline — hoy si se corta la red, la mutación se pierde. La
      app es local-first para leer, no para escribir. Evaluar cola de
      mutaciones según quejas reales de usuarios.
- [ ] Decidir el grandfathering formal: qué pasa a largo plazo con cuentas
      `proSource = 'grant'` (hoy: cuentas de prueba propias).
