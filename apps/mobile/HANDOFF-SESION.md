# Handoff de sesión — 2026-07-09 (tarde)

> Ver también `ROADMAP-PARIDAD.md` (mapa completo web→móvil).

## ✅ Lo que se hizo esta sesión
- **🎤 Dictado por voz del asistente (fase 2)** — `useDictation.ts` + `VoiceWave.tsx`,
  cableados en `AssistantSheet`. `expo-speech-recognition`, es-ES, corte a 12s.
  Dev build recompilado (`prebuild --clean` + `run:android`).
- **⌨️ Arreglo del teclado en las hojas** — el `BottomSheet` vive dentro de un
  `Modal`, que en Android es una ventana aparte: el `KeyboardProvider` de la raíz
  no llegaba y el teclado tapaba los inputs. Ahora hay un provider propio dentro
  del Modal.
- **🔔 Notificaciones del gecko (feed + toaster)** — `src/features/notifications/*`,
  montado global en `app/_layout.tsx`.

## ⏳ SIN verificar en device (te toca)
1. **Transcripción por voz.** No se puede probar en el OPPO PKD130: es del mercado
   chino, su ROM no expone ningún `android.speech.RecognitionService`
   (`getSpeechRecognitionServices()` → `[]`, sin `com.google.android.tts` ni
   `com.google.android.as`; Play responde *"Resource unavailable in your location"*).
   Sí verificado: el módulo carga, `isRecognitionAvailable()` da `false`, y el
   fallback degrada limpio (no se dibuja la onda, queda solo el campo de texto).
   **Hace falta otro Android con servicios de Google, o un emulador con imagen Google APIs.**
2. **El toast del gecko.** Nunca se vio en pantalla.

### Cómo probar el toast del gecko
Con tu cuenta el motor probablemente **no emita nada** (tus hábitos están archivados →
`totalToday=0` y `daysAbsent=0` → el decisor devuelve `null`). Para ver el diseño:

```bash
# apps/mobile/.env
EXPO_PUBLIC_GECKO_DEMO=all         # las 8 categorías, una por vez
# o una sola: morning|streak_saver|milestone|weekly|evolution|winback|skin_teaser|skin_unlock
```
Reiniciá Metro (`npm run start`). A los ~1.2s de entrar aparece el primer toast
arriba y centrado. Tocalo (o cambiá de tab) → sale con su animación (400ms) y a los
250ms entra el siguiente. Con `all` recorrés las 8 sin reiniciar nada; el ritmo lo
ponés vos, no hay auto-avance.

Mientras la demo está activa **NO se consulta el backend**: las muestras no traen
`id`, así que tocarlas no llama a `/opened`, y el polling queda apagado para que no
se mezcle una notificación real con el recorrido.

Solo corre en `__DEV__`. **Borrá la línea del `.env` cuando termines.**

Qué mirar: tarjeta clara (es un sticker, no sigue el tema oscuro), gecko a la izquierda,
chip de color arriba (`DÍA 7` para milestone), entrada con rebote y salida rotando.
La variante `skin_unlock`/`skin_teaser` cuelga el gecko del borde derecho.

Verificado por curl (sin device): `/notifications/pending` devuelve el shape que esperan
los tipos, y `POST /:id/opened` la saca de pendientes.

## 🔜 Pendiente
1. 🔑 Google login · ✉️ reset/verify password (pantallas; wrappers del cliente ya existen).
2. 💎 Pro — bloqueada: no hay checkout ni en el web.
3. ✏️ Editar nombre — bloqueada: no existe `PATCH /me` en el backend.
4. Deuda: `catalog.ts` duplicado entre web y móvil (ver ROADMAP).
5. Deuda: `assets/notifications/gecko-general.png` es un placeholder (copia de `lagarto-1.png`).

## ⚠️ Ojo / data
- `tomar agua` se archivó sola durante la sesión (alguien usó el teléfono: también
  apareció un item `hola` creado 18:07 y completado 18:10). **Ya se desarchivó.**
- **Limpieza hecha:** se borraron `testoppo@recallyah.test` y las 3 cuentas
  `gecko*@recallyah.test`. El borrado cascadea a items/completions/notas/tags/
  pet_states/notification_*. Queda pendiente la nota vacía `mrcdqf5758zzs67j`.
- **REGLA: crear usuarios de prueba dispara correos reales por Brevo** (verificación
  + bienvenida). Antes de registrar cuentas de test, poné `BREVO_API_KEY=""` en el
  `.env` del backend: `brevo.service.ts` lo detecta y no envía, y el registro sigue
  funcionando (los correos son best-effort). Verificar el email **no** es obligatorio
  para usar la API. No hay flag de skip ni blocklist de dominios: habría que escribirla.

## 🔧 Cómo retomar el entorno (tras reiniciar la PC)
Topología: backend+DB desde `C:\Users\david\recallyah`; Metro desde este repo.
1. **Docker Desktop** → arranca solo `recallyah-mysql` (`restart: unless-stopped`).
2. **Backend:** `cd C:\Users\david\recallyah\backend && npm run start:dev` (:8787).
3. **Metro:** `cd C:\Users\david\recallyah-mono\apps\mobile && npm run start` (sin `--localhost`).
4. **USB reverses:** `adb reverse tcp:8787 tcp:8787 && adb reverse tcp:8081 tcp:8081`
   (`.env` usa `localhost` → depende del reverse).
5. Lanzar dev client: `adb shell am start -a android.intent.action.VIEW -d "recallyah://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"`.

### Gotchas
- **Los `adb reverse` se caen al desconectar el USB** y la app cae a un bundle viejo
  (redbox con `loadJSBundleFromAssets`). Rearmalos y reiniciá la app.
- `TaskStop` sobre `npm run start` mata el `npm` pero **no el `node` hijo**: el 8081
  queda ocupado y `expo start` pide otro puerto. Matá el PID a mano.
- `pm clear com.recallyah.app` está **bloqueado** en este OPPO (ColorOS, SecurityException).
- Cuenta logueada en el cel: **oscar wu** (`owu16100@gmail.com`).
