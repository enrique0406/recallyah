# Recallyah — Pendientes para revisar a futuro

> Checklist de cosas que NO bloquean el lanzamiento pero que hay que retomar.
> Organizado por CUÁNDO revisar cada una. Actualizado: 2026-07-13.

---

## 🔜 AHORA (esta semana, mientras Claude Code hace el Bloque B)

- [ ] **Cuenta de Sentry** — sentry.io, plan gratis, proyecto Node.js/NestJS,
      copiar el DSN y pasárselo a Claude Code para cerrar A8.
- [ ] **Cuenta de Backblaze B2** — bucket privado `recallyah-backups`,
      Application Key restringida al bucket. Pasar keyID + applicationKey para
      el OFFSITE_DEST del backup.
      ⚠️ Verificar que un dump real llegue al bucket (no solo que el script corra).
      ⚠️ Credenciales al `.env` del servidor, NUNCA commiteadas.
- [ ] **Confirmar con Claude Code** el estado de A1 (4 timeouts), A6
      (validación de existingTags) y pm2-logrotate — no aparecían en su tabla
      de verificación del Bloque A.
- [ ] **Decidir el límite de hábitos del plan Free** (típico: 3–7). Es la
      variable de todo el sistema de congelamiento del downgrade (D4).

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
- [ ] **Turnstile o backoff en `POST /auth/login`** (C2) — hoy solo tiene límite
      por IP; con bcrypt a 12 rondas, un ataque distribuido es un DoS de CPU.
- [ ] **Factura de OpenAI** — cuando crezca: evaluar pasar la voz al
      reconocimiento del sistema operativo (ahorra Whisper) y, más adelante,
      modelo propio en servidor (eliminaría el consentimiento de terceros).

## 🔧 AL HACER DEPLOY A PRODUCCIÓN (checklist de un solo uso)

- [ ] **`TRUST_CF_HEADER=true`** si el API queda detrás de Cloudflare — si se
      olvida, el rate limiter ve la IP del proxy y TODO el tráfico mundial
      cuenta como una sola IP (fallo silencioso y catastrófico).
- [ ] Verificar que Sentry reciba un error de prueba en producción.
- [ ] Verificar que el backup diario corra en producción y llegue a Backblaze.
- [ ] Confirmar que las migraciones de Prisma corran en el deploy (hoy no son
      automáticas en el arranque de PM2).
- [ ] Monitor de uptime apuntando a `/api/health` (que ya toca la DB).

## 🧹 DEUDA MENOR (cuando haya un rato)

- [ ] `catalog.ts` duplicado entre web y móvil — unificar o extender el test de
      drift a la copia del móvil.
- [ ] `gecko-general.png` es copia byte a byte de `lagarto-1.png` — reemplazar
      por el asset real.
- [ ] Tests del backend (hoy: cero). Prioridad: `POST /billing/verify` con
      respuestas de tienda mockeadas, y la validación del downgrade (D4) —
      donde un bug cuesta plata.
- [ ] Escrituras offline — hoy si se corta la red, la mutación se pierde. La
      app es local-first para leer, no para escribir. Evaluar cola de
      mutaciones según quejas reales de usuarios.
- [ ] Decidir el grandfathering formal: qué pasa a largo plazo con cuentas
      `proSource = 'grant'` (hoy: cuentas de prueba propias).
