# Handoff de sesión — 2026-07-09/10

> Mapa de todo lo hecho hoy y por dónde seguir. Ver también `ROADMAP-PARIDAD.md`.
> **Regla nueva de trabajo:** David prueba en el dispositivo, Claude codifica.

---

## 🎯 Por dónde seguir mañana (lo primero)

**Verificar los recordatorios de evento** (`95dd7c6`). Es lo último que se hizo y
lo único que quedó sin correr en el teléfono.

1. Metro está caído: `cd apps/mobile && npm run start` (el `.env` ya está limpio,
   sin `EXPO_PUBLIC_GECKO_DEMO`).
2. Rearmar reverses: `adb reverse tcp:8787 tcp:8787 && adb reverse tcp:8081 tcp:8081`.
3. El dev build **ya está recompilado e instalado** con `expo-notifications`.
4. En la app: crear un evento (FAB `+` → hora exacta) con **recordatorio 2 minutos
   en el futuro**. Cerrar la app del todo.
5. Debería aparecer una notificación del sistema en la bandeja a esa hora, con el
   nombre del evento. Al tocarla, la app abre en Rutinas (o en el detalle si es
   hábito).
6. Android puede pedir permiso de notificaciones la primera vez. Aceptar.

Si no dispara: mirar `adb shell dumpsys alarm | grep recallyah` y los logs de
`RemindersSync`.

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

1. **Recordatorios de evento** — ver arriba. Es la tarea de mañana.
2. **Transcripción por voz.** El OPPO PKD130 es del mercado chino y su ROM no
   expone ningún `android.speech.RecognitionService`
   (`getSpeechRecognitionServices()` → `[]`; Play responde *"Resource unavailable
   in your location"*). El fallback degrada limpio: sin reconocedor, la onda no se
   dibuja y queda solo el campo de texto. **Hace falta otro Android con servicios
   de Google, o un emulador con imagen Google APIs.**
3. **`habit_counter` y `day_end`** — el backend ya los emite, nunca se vieron.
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
1. Verificar recordatorios de evento (mañana).
2. 🔑 Google login · ✉️ reset/verify password (wrappers del cliente ya existen).
3. 💎 Pro — bloqueada: no hay checkout ni en el web.
4. ✏️ Editar nombre — bloqueada: no existe `PATCH /me` en el backend.
5. **Verificación de email**: se envía pero **no bloquea nada** (`JwtAuthGuard`
   nunca lee `emailVerified`). Decidir si debe restringir algo o se elimina.
6. Deuda: `catalog.ts` **duplicado** entre `recallyah/frontend` y el móvil. En el
   web es fuente de verdad y desde ahí se genera el push-copy del backend (con un
   test que falla si drifta) — ese test **no ve** la copia del móvil.
7. Deuda: `assets/notifications/gecko-general.png` es un placeholder (copia byte a
   byte de `lagarto-1.png`).
8. Deuda: el push nativo del gecko nunca llega. `push_tokens` está vacía y el
   móvil no registra token. El backend ya tiene `ExpoPushService` y un cron horario.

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
