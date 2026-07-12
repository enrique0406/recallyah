# Handoff de sesión — 2026-07-09/10

> Mapa de todo lo hecho hoy y por dónde seguir. Ver también `ROADMAP-PARIDAD.md`.
> **Regla nueva de trabajo:** David prueba en el dispositivo, Claude codifica.

---

## 🎯 Por dónde seguir (lo primero)

Al 2026-07-11 ya están verificados en device: recordatorios de evento (fix OPPO),
`habit_counter`/`day_end` (demo + motor real), **reset de contraseña** y
**verificación de correo** (banner + reenviar). Lo siguiente por hacer, en orden:

0. 🚀 **LEER `LANZAMIENTO.md`** (raíz del monorepo, escrito 2026-07-12). Es el plan
   completo para salir a las tiendas: qué causa rechazo (ojo: `USE_EXACT_ALARM`
   BLOQUEA la publicación en Play), qué se cae con carga real, cómo implementar la
   compra, y el timeline (la cuenta personal de Play exige 12 testers × 14 días).
   Trae un "Plan para mañana" con el orden sugerido.

   Estado de esta sesión: la cuenta `owu16100@gmail.com` quedó en **free**
   (`isPro=0`) para probar el paywall. El `.env` del móvil apunta a la **wifi**
   (`192.168.100.77`), no a localhost — si cambia la IP por DHCP hay que
   actualizarlo. Se recompiló el dev client (se agregó `react-native-pager-view`).
0b. **Verificar el paywall de Pro en el device** (ver punto 3 de 🔜 Pendiente).
1. **Google login** — David lo dejó para más adelante (2026-07-11). Los wrappers
   del cliente existen; falta el botón + Google Identity en nativo.
2. Decidir si `habit_counter`/`day_end`/`streak_saver` van por bandeja del SO o
   quedan como toast del gecko.
3. Ver la lista completa en **🔜 Pendiente**.

Para levantar el entorno: ver **🔧 Entorno** al final.

---

## 🔔 Fix: los recordatorios no disparaban en OPPO/ColorOS

Síntoma: se creaba el recordatorio, se agendaba la alarma, pero **nunca llegaba la
notificación**. Causa raíz: `expo-notifications` (`ExpoSchedulingDelegate.kt`) usa
`setExactAndAllowWhileIdle` **solo si** `canScheduleExactAlarms()`; sin permiso caía
a `setAndAllowWhileIdle` (**inexacta**) y **ColorOS la difería ~3 días** (visible en
`dumpsys alarm`: `whenElapsed` empujado +72 h, `flags 0x20`, sin `exactAllowReason`).

Arreglo (verificado): agregado `android.permission.USE_EXACT_ALARM` en
`app.json → expo.android.permissions`. Se auto-otorga al instalar. Es permiso
**nativo** → hubo que **recompilar el dev client** (`npx expo run:android`). Tras el
fix la alarma sale `flags=0x4` + `exactAllowReason=policy_permission` (exacta) y
dispara puntual con la app cerrada.

Gotchas encontrados: `android/` está gitignored (CNG, fuente = `app.json`);
`expo run:android` **no re-corre el prebuild** si `android/` ya existe (el primer
build salió sin el permiso — se editó el manifest a mano y se recompiló); y
**reinstalar la app tira el `adb reverse` de 8787** → arranca en modo *invitado* y
`RemindersSync` no programa nada (rearmar el reverse y relanzar).

Además se corrigió `RemindersSync`: la firma que decide cuándo reprogramar ahora
incluye `startTime` e `isHabit` (antes, editar solo la hora de inicio o el toggle de
hábito dejaba la notificación con texto/enrutado viejos).

---

## ✅ Lo que se hizo hoy

### Móvil (`recallyah-mono`, rama `scaffold/monorepo-mobile`)
| Commit | Qué |
|---|---|
| `cdc9dc0` | 🎤 Dictado por voz del asistente (fase 2), es-ES, corte a 12s |
| `324239d` | ⌨️ El teclado ya no tapa los inputs de las hojas |
| `c9f7f00` | 🔔 Notificaciones del gecko: feed in-app + toaster |
| `a93cf19` | `EXPO_PUBLIC_GECKO_FORCE_SLOT` para probar el motor real |
| `ce665ef` | `EXPO_PUBLIC_GECKO_DEMO=all` recorre las 8 categorías |
| `dabfcf7` | Pluralización del copy (sincronizada con el web) |
| `3abfac8` | El gecko de la esquina se salía de la pantalla |
| `7b86bdd` | Los toasts se descartan con **swipe** y ya no se van solos |
| `1d2130e` | Catálogo sincronizado (skins por puntos + avisos nuevos) |
| `95dd7c6` | 📅 Recordatorios de evento como notificación del SO |

### Backend + web (`recallyah`, rama `mejoras-fase-1-3`)
| Commit | Qué |
|---|---|
| `8cfcff0` | `SKIP_EMAILS=1` apaga todos los correos en desarrollo |
| `5f8f2da` | Pluralización del copy del gecko ("1 hábitos" → "1 hábito") |
| `f25e364` | Skins atados al desbloqueo REAL + `habit_counter` y `day_end` |

---

## 🐛 Bugs reales encontrados (no eran cosméticos)

1. **El teclado tapaba los inputs de todas las hojas.** En Android un `Modal` es
   una ventana aparte: ni el `adjustResize` de MainActivity ni el
   `KeyboardProvider` de la raíz llegaban. Hojas de alto fijo se **suben**; las de
   alto automático se **encogen** (subirlas les sacaba el input de pantalla).
2. **El swipe marcaba la notificación como abierta.** El `Pressable` de RN no se
   cancela cuando el `Pan` de gesture-handler se activa: descartar un toast
   disparaba también el `onPress` y ensuciaba el CTR. Resuelto con
   `Gesture.Exclusive(pan, tap)`.
3. **Un hábito contaba como completo con UNA marca**, aunque su meta fueran 9
   veces. Rompía `completedBeforeNoon`, `streak_saver` y habría roto los avisos
   nuevos. Ahora la completitud mira `completions.count >= target.count`.
4. **Los skins prometían cosas que no existen.** El motor los ataba a umbrales de
   RACHA con nombres inventados (`explorador`, `aventurero`, `campeón`...). Los
   geckos reales son `mago`/`ninja`/`princesa` y se desbloquean por **puntos**
   (270 c/u). Reescrito. `user_skins` ahora guarda el tipo, no el umbral.
5. **Los avisos de evento no existían.** `reminderTime` se guardaba y viajaba al
   snapshot, pero **nadie lo leía**: ni push, ni correo, ni nada.

---

## ⏳ SIN verificar en device

1. ~~**Recordatorios de evento**~~ — ✅ verificados 2026-07-10 (ver fix arriba).
2. **Transcripción por voz.** El OPPO PKD130 es del mercado chino y su ROM no
   expone ningún `android.speech.RecognitionService`
   (`getSpeechRecognitionServices()` → `[]`; Play responde *"Resource unavailable
   in your location"*). El fallback degrada limpio: sin reconocedor, la onda no se
   dibuja y queda solo el campo de texto. **Hace falta otro Android con servicios
   de Google, o un emulador con imagen Google APIs.**
3. ~~**`habit_counter` y `day_end`**~~ — ✅ **verificados end-to-end** (2026-07-10).
   Render vía demo (faltaban en `DEMO_SAMPLES`/`DEMO_ORDER` de `dev.ts`, por eso
   "nunca se veían" — arreglado) **y** motor real con `FORCE_SLOT=evening`:
   habit_counter con `tomar agua` 5/9 (visto en device); day_end confirmado por
   endpoint directo + creado por la app (día incompleto, hora local ≥ 19). Los
   datos de prueba se restauraron. Nota: el `FORCE_SLOT` reset del cap crea un
   `notification_event` real por cada pull.
4. **Toasts del gecko con una notificación REAL** (con `EXPO_PUBLIC_GECKO_FORCE_SLOT`).

---

## 🧭 Decisión de arquitectura tomada hoy

**Dos canales de notificación:**
- **Importante → notificación del sistema** (bandeja del SO, aunque la app esté
  cerrada; al tocarla abre la app). Hoy: los **recordatorios de evento**, con
  notificaciones **locales**. NO por correo: mandar avisos diarios por Brevo quema
  la reputación del remitente.
- **No importante → toast in-app** (el gecko). Se queda hasta que el usuario lo
  aparta con swipe.

Pendiente de decidir: si `habit_counter` / `day_end` / `streak_saver` también
deberían salir por la bandeja del SO, o quedarse como toast.

---

## 🔬 Cómo probar cada cosa

### Toasts del gecko (diseño, sin backend)
```bash
# apps/mobile/.env
EXPO_PUBLIC_GECKO_DEMO=all   # o una sola: morning|streak_saver|milestone|weekly|
                             # evolution|winback|skin_teaser|skin_unlock|habit_counter|day_end
```
Reiniciar Metro. Aparece el primero a ~1.2s; se descarta con **swipe** o toque y
entra el siguiente. Con la demo activa **no se consulta el backend**.

### Motor real del gecko
```bash
EXPO_PUBLIC_GECKO_FORCE_SLOT=morning   # o evening|weekly
```
Ojo: **cada pull resetea `pushesSentToday` y crea `notification_event` reales**, y
el polling reintenta cada 3 min. Sacar la variable al terminar.
Con `evening` puede no salir nada: si completaste todo antes del mediodía, el
motor calla el resto del día (`completedBeforeNoon`).

**Ambas variables son solo `__DEV__`. Borralas del `.env` al terminar.**

---

## 🔜 Pendiente
1. ✅ ~~Verificar recordatorios de evento~~ — hecho (2026-07-10).
2. ✅ ~~reset/verify password~~ — hecho y verificado en device (2026-07-11):
   pantalla "olvidé mi contraseña" en el login (apply en el web, no deep link por
   seguridad) + banner de verificación en Ajustes con reenviar. En dev no llega el
   correo por `SKIP_EMAILS=1` (es esperado). 🔑 Google login queda pendiente
   (David lo pospuso).
3. 💎 Pro — **paywall hecho (2026-07-11)**. Botón "Pro" global (montado en el
   layout de tabs junto al asistente → sale en las 5 secciones), sección PLAN en
   Ajustes, y **al chocar un límite del plan gratis se abre la hoja Pro** con el
   aviso de tope: crear evento #16 (FAB de Rutinas / FAB de Calendario /
   plantilla que no entra entera), etiqueta #6, o pedido de IA de +50 palabras.
   El 403 del server al crear un item también la abre (red de seguridad si el
   snapshot cacheado quedó viejo). Sigue **sin checkout**: activar es self-serve
   (`POST /auth/pro`), no cobra.
   ⚠️ Se corrigió una promesa falsa: el copy decía "etiquetas ilimitadas" pero el
   cap de tags no miraba `isPro`. Ahora **gratis 5 → Pro 12**; 12 es el techo real
   porque el color es único por tag en la DB (`@@unique([userId, color])`) y la
   paleta tiene 12 colores. La paleta del móvil (tenía 5) se sincronizó con la del
   web. Sin migración: es solo lógica de negocio.
4. ✅ ~~Editar nombre~~ — hecho (2026-07-11): `PATCH /auth/me` + edición inline en
   el perfil de Ajustes. También se agregó **cambiar contraseña** (`POST
   /auth/change-password`, hoja en Ajustes con ojo mostrar/ocultar; rota el token
   y re-firma este device). Gestión de cuenta en el móvil queda bastante completa
   (falta solo Google login).
5. ✅ ~~**Verificación de email**~~ — DECIDIDO (2026-07-11): recordatorio suave, NO
   bloquea nada (a propósito; `JwtAuthGuard` no lee `emailVerified`). Descartado
   bloquear o eliminar.
6. Deuda: `catalog.ts` **duplicado** entre `recallyah/frontend` y el móvil. En el
   web es fuente de verdad y desde ahí se genera el push-copy del backend (con un
   test que falla si drifta) — ese test **no ve** la copia del móvil.
7. Deuda: `assets/notifications/gecko-general.png` es un placeholder (copia byte a
   byte de `lagarto-1.png`).
8. Deuda: el push nativo del gecko nunca llega. `push_tokens` está vacía y el
   móvil no registra token. El backend ya tiene `ExpoPushService` y un cron horario.
9. Producción: `USE_EXACT_ALARM` requiere en Google Play un **formulario de
   declaración** (la app debe calificar como recordatorio/alarma de función central).
   Antes de publicar, completarlo o evaluar `SCHEDULE_EXACT_ALARM` con permiso runtime.

---

## ⚠️ Data
- **La base quedó con UN solo usuario: `owu16100@gmail.com`.** Se borraron 41
  cuentas de prueba (incluidas `joseguev379@gmail.com` y `demo@recallyah.dev`, a
  pedido). Cero huérfanos: las 11 FKs a `users` son `ON DELETE CASCADE`.
- **Regla: crear usuarios de prueba dispara correos reales** (verificación +
  bienvenida). Poner `SKIP_EMAILS=1` en el `.env` del backend **y reiniciar el
  proceso** (nest watch no recarga el `.env`). Se ignora si `NODE_ENV=production`.
- `tomar agua` se desarchivó. Sigue con sus 1078 completions.
- El token JWT dura **7 días**: si el celular dice "sin token → invitado", es que
  expiró. Hay que entrar a mano; nadie puede hacerlo por vos.

---

## 🔧 Entorno
Backend+DB desde `C:\Users\david\recallyah`; Metro desde este repo.
1. **Docker Desktop** → `recallyah-mysql` arranca solo.
2. `cd C:\Users\david\recallyah\backend && npm run start:dev` (:8787).
3. `cd C:\Users\david\recallyah-mono\apps\mobile && npm run start`.
4. `adb reverse tcp:8787 tcp:8787 && adb reverse tcp:8081 tcp:8081`.
5. `adb shell am start -a android.intent.action.VIEW -d "recallyah://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"`.

### Gotchas (todos mordieron hoy)
- **Los `adb reverse` se caen al desconectar el USB.** La app cae a un bundle
  viejo (redbox con `loadJSBundleFromAssets`). Rearmarlos y reiniciar la app.
- **Matar el `npm` NO mata el `node` hijo**: el 8081 queda ocupado y `expo start`
  pide otro puerto. Matar el PID: `Get-NetTCPConnection -LocalPort 8081`.
- Las `EXPO_PUBLIC_*` **se hornean en el bundle**: cambiarlas exige reiniciar Metro.
- `pm clear com.recallyah.app` está **bloqueado** en este OPPO (ColorOS).
- El backend tampoco recarga el `.env` con `start:dev`: hay que reiniciar el proceso.
