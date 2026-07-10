# Roadmap de paridad — App móvil Recallyah

> Estado verificado al **2026-07-09** contra el código real (no de memoria).
> Fuentes: `recallyah/backend` (NestJS), `recallyah/frontend` (web React) y
> `recallyah-mono/apps/mobile` (Expo/RN). El móvil busca paridad con el web.

---

## TL;DR

El **único hueco grande y greenfield** es el **🤖 asistente IA**. Todo lo demás
que falta es mediano (notificaciones del gecko) o chico/incompleto-en-web (Pro,
Google login, reset password). El detalle de hábito con stats/heatmap, el
accent-color picker, templates, notas rich-text, calendario y ajustes **ya
están hechos** en el móvil (el handoff viejo los daba por faltantes).

---

## ❌ Lo que FALTA en el móvil

| # | Feature | Backend | Web | Prioridad |
|---|---------|:---:|:---:|:---:|
| 1 | ~~🤖 Asistente IA (texto)~~ ✅ HECHO (2026-07-09) | ✅ | ✅ | — |
| 2 | ~~🎤 Dictado por voz (fase 2)~~ ✅ HECHO, sin verificar en device | ✅ | ✅ | — |
| 3 | ~~🔔 Notificaciones del gecko (feed + toaster)~~ ✅ HECHO, sin verificar en device | ✅ | ✅ | — |
| 4 | 💎 Pro / paywall | — | 🟡 sin checkout | Baja |
| 5 | 🔑 Login con Google (UI) | ✅ | ✅ | Baja |
| 6 | ✉️ Reset password / Verificar email (UI) | ✅ | ✅ | Baja |
| 7 | 📄 Legal: reembolsos | — | ✅ | Baja (atada a #4) |
| 8 | ✏️ Editar nombre | ❌ **no hay endpoint** | ✅ | Bloqueada |

---

## 📊 Matriz de paridad COMPLETA (todo el web → móvil)

Inventario exhaustivo de rutas/features del web y su estado en el móvil.
Leyenda: ✅ hecho · 🟡 parcial · ❌ falta · ➖ no aplica al móvil.

| Área (ruta web) | Feature | Móvil |
|---|---|:---:|
| **Rutinas** (`/`) | Lista + lentes (Hoy/Semana/Horario/Libre/#tags) | ✅ |
| | Templates (mañana/after-work/gym) | ✅ |
| | Crear/editar (`CreateSheet`), swipe, agrupar por franja | ✅ |
| | Reordenar (drag) | 🟡 backend listo; sin drag nativo Fabric-compat |
| **Hábitos** (`/habitos`) | Lista, anillo de progreso hoy, rachas | ✅ |
| | Mascota gecko (`PetZone`) + colección + huevo | ✅ |
| | Contador multi-por-día (`HabitCounterSheet`) | ✅ |
| **Detalle hábito** (`/habitos/:id`) | Racha actual/mejor, consistencia 30d | ✅ |
| | Heatmap 30/90d corregible | ✅ |
| | Editor de meta (daily/días-sem/días-esp) + tags | ✅ |
| **Notas** (`/notas`, `/notas/:id`) | Lista agrupada, búsqueda, pin, swipe-borrar+undo | ✅ |
| | Editor rich-text TipTap (HTML) + barra de formato | ✅ |
| **Calendario** (`/calendario`) | Grilla del mes + nav, agenda por franja | ✅ |
| | Río de fuego (racha), puntos de evento, filtros tipo/tag | ✅ |
| | Crear evento de fecha fija | ✅ |
| | Notas con #tag | ✅ |
| **Ajustes** (`/config`) | Perfil (avatar+nombre+email) | ✅ |
| | Tema claro/oscuro/sistema + **accent-color picker** | ✅ |
| | Sonido al palomear | ✅ |
| | Cuenta: cerrar sesión / otras sesiones / eliminar cuenta | ✅ |
| | Editar nombre | ❌ (no hay endpoint `/me` PATCH) |
| | **Plan / Pro** | ❌ |
| **Asistente IA** (`ChatSheet`) | Captura por **texto** → extrae → crea | ✅ (2026-07-09) |
| | Dictado por **voz** (12s) | ❌ fase 2 (`expo-speech-recognition`) |
| **Notificaciones gecko** (`GeckoToaster`/feed) | Feed + toaster del gecko | ❌ |
| **Pro / paywall** (`ProModal`) | Límites free, modal $3.99, botón Pro | ❌ (incompleto en web: sin checkout) |
| **Auth** | Login / Registro (email+pass) | ✅ |
| | Reset password (UI) | ❌ (wrapper en cliente) |
| | Verificar email (UI) | ❌ (wrapper en cliente) |
| | Login con Google (UI) | ❌ (wrapper en cliente) |
| | Turnstile (anti-bot) | ❌ |
| **Legal** | Privacidad / Términos | ✅ |
| | Reembolsos | ❌ (atada a Pro) |
| **Público / marketing** | Landing, waitlist, intro video, cursor glow | ➖ (superficie web) |

---

## 1. 🤖 Asistente IA — PRIORIDAD

### Qué es (importante)
**No es un chatbot.** Es un **extractor**: el usuario escribe (o dicta) algo en
lenguaje natural — ej. *"tomar agua 3 veces al día y correr lunes y miércoles a
las 7am"* — y la IA devuelve **items estructurados listos para crear** como
hábitos/rutinas. No conversa, no edita, no responde.

### Backend — YA LISTO
- **Endpoint:** `POST /api/ai/extract`
- **Auth:** JWT requerido (`Authorization: Bearer <token>` — el móvil ya usa este modo)
- **Body:** `{ text: string (1–500 chars), existingTags?: string[] }`
- **Respuesta (HTTP 200 siempre en happy path):**
  - Éxito: `{ ok: true, items: ExtractedItem[] }`
  - Fallo: `{ ok: false, message: string }` (mensaje en español, listo para mostrar)
- **`ExtractedItem`:** `{ text, isHabit, startTime?, endTime?, days?: number[] (0=dom..6=sáb), tag?, target? }`
  - `target` (solo si `isHabit`): `{ type: 'daily'|'days_per_week'|'specific_days', count?, days? }`
- **Límites:** 429 si se pasa de cuota (100/día por usuario) o burst (20/min por IP). Mostrar `message`.
- **Modelo:** OpenAI `gpt-4o-mini`, `OPENAI_API_KEY` **ya configurada en el backend local** (`sk-proj…`, 164 chars) → se prueba en el cel de una.
- Referencia web: `frontend/src/data/ai.ts` (`extractItems`).

### Web — referencia de UX
- Botón flotante 🤖 (`frontend/src/features/assistant/components/ChatSheet.tsx`),
  montado global. Abre una hoja con **texto o voz**.
- Voz: `SpeechRecognition` del browser (`es-ES`, máx 12s). **En RN no existe** →
  se necesita `expo-speech-recognition` (fase 2).
- Al enviar: `extractItems(text, tags)` → crea los items → navega a Hábitos (si
  todos son hábitos) o Rutinas.
- Free-plan: si no es Pro y el texto > 50 palabras, bloquea y abre modal Pro
  (esto es gating de Pro; en móvil no hay Pro todavía).

### Móvil — plan de integración (greenfield, 0% hoy)
Punto de enganche natural: el campo de texto libre de
`src/features/routines/CreateSheet.tsx` y/o una hoja nueva de asistente que
reusa `useItemMutations().createItem` + `NewItemInput`.

**Fase 1 — texto (v1, sin recompilar nativo):**
1. `src/features/assistant/api.ts` → `extractItems(text, existingTags)` usando el
   `api.request` del cliente (`packages/api-client`). Reusar tipos de `@recallyah/schemas` si aplica.
2. `src/features/assistant/AssistantSheet.tsx` → `BottomSheet` con input de texto
   (cap 500 chars), botón enviar, estados loading/error, y **preview de items
   extraídos** antes de crear (checkbox por item para descartar).
3. Botón de entrada: FAB 🤖 en Rutinas/Hábitos (o acción en el `+` existente).
4. Al confirmar: loop de `createItem(input, tags)` (resuelve/crea tags primero,
   igual que hoy). Invalida `["snapshot"]`. Navega a donde caen los items.
5. Manejo de 429 → mostrar `message`. 401 → ya lo maneja el cliente.

**Fase 2 — voz:**
6. `expo install expo-speech-recognition` (o equivalente Fabric-compatible).
7. **Recompilar el dev build** (`npx expo run:android`) + Metro `-c` (módulo nativo nuevo).
8. Botón mic en la hoja: dictado `es-ES`, cap ~12s, countdown, permiso RECORD_AUDIO.

**Notas:**
- El backend rechaza texto > 500 → cortar del lado del cliente.
- Sin Pro en móvil ⇒ no aplicar el gating de 50 palabras por ahora.

---

## 2. 🔔 Notificaciones del gecko — HECHO (2026-07-09)
- Backend: motor completo. La **migración YA está aplicada** (verificado contra
  `_prisma_migrations`: `gecko_notifications_and_completed_at`, `push_subscriptions`,
  `add_push_tokens` todas en `ok`). El doc viejo decía que estaba pendiente: era falso.
- Contrato verificado por curl end-to-end: `GET /api/notifications/pending` devuelve
  `{notifications:[{id,category,i18nKey,params,characterId}]}` y `POST /api/notifications/:id/opened`
  la saca de pendientes.
- Móvil: `src/features/notifications/*` — `types/catalog/resolve` copiados **literal** del web,
  `messengers` adaptado a `require()` de RN, `store` (zustand), `GeckoToast` + `GeckoToaster`
  (reanimated), `useGeckoFeed` (pull + polling 3 min + refetch al volver del background).
  Montado en `app/_layout.tsx` vía `GeckoLayer`.
- **Deuda:** `catalog.ts` está DUPLICADO (web y móvil). En el web es "fuente de verdad única"
  y el push del backend se genera desde él → puede derivar. No se pudo compartir porque el web
  con notificaciones vive en el repo `recallyah`, no en este monorepo (el `frontend/` de acá es
  una copia vieja sin esa feature). Mover a `packages/` cuando se unifiquen.
- **Sin portar:** el sonido (`sound.ts` usa Web Audio) y el push nativo (tema aparte, ver
  `produccion-pendientes`). El sprite `gecko-general.png` sigue siendo un placeholder
  (copia byte a byte de `lagarto-1.png`).

## 3. 💎 Pro / paywall
- Incompleto **también en web** (`isPro()` hardcodeado `false`, sin checkout activo, `PRO_CHECKOUT_URL` por env).
- Web: `shared/pro.ts` (límites free: eventos 15, tags 5, aiWords 50), `ProModal.tsx` ($3.99/mes).
- Móvil: nada. **Esperar a que haya checkout** antes de portar.

## 4. 🔑 Login con Google
- Backend `POST /auth/google` ✅. Cliente móvil tiene wrapper `loginWithGoogle`.
- Falta: botón/pantalla en `src/auth/AuthScreen.tsx` + flujo OAuth nativo (`expo-auth-session`).

## 5. ✉️ Reset password / Verificar email (UI)
- Cliente móvil tiene los wrappers (`forgot-password`, `reset-password`, `verify-email`), sin pantallas.
- Web: `features/auth/screens/*`. Menor.

## 6. 📄 Legal: reembolsos
- Web tiene `RefundScreen`. Atada al paywall (#3). Sumar link en Ajustes → Legal cuando exista Pro.

---

## ✅ Lo que YA está en el móvil (verificado)

- **Detalle de hábito** (`app/habito/[id].tsx` → `src/features/habits/HabitDetail.tsx`, 319 líneas):
  racha actual, mejor racha, consistencia 30d, **heatmap 30/90d corregible**, editor de meta (daily/días-por-semana/días-específicos) y tags.
- **Accent-color picker** en Ajustes (`ACCENTS` swatches).
- **Templates** de rutinas (`src/domain/templates.ts`).
- **Notas rich-text** (tentap/TipTap en WebView, toolbar propio) — `app/nota/[id].tsx`.
- **Calendario** (grilla + río de fuego + agenda + filtros por tipo/tag + notas-por-#tag).
- **Ajustes** (perfil, tema con override claro/oscuro/sistema, sonido, cuenta, legal).
- Auth base (login/registro con `Bearer` + SecureStore), PetZone/gecko, mutaciones optimistas sobre el snapshot `["snapshot"]`.

---

## Orden sugerido
1. ~~🤖 IA fase 1 (texto)~~ ✅
2. ~~🎤 IA fase 2 (voz)~~ ✅ — **falta verificar la transcripción en un device con
   servicios de Google.** El OPPO PKD130 de pruebas es del mercado chino y no expone
   ningún `android.speech.RecognitionService`.
3. ~~🔔 Notificaciones del gecko~~ ✅ — falta verificación visual del toast.
4. 🔑 Google login · ✉️ reset/verify (pantallas; los wrappers del cliente ya existen).
5. 💎 Pro — bloqueada aguas arriba: no hay checkout ni en el web.

---

## Arquitectura relevante (para quien implemente)
- **Read model único:** `GET /data` → react-query key `["snapshot"]` (`src/features/habits/api.ts`). Todo feature lee de ahí.
- **Mutaciones optimistas:** `setQueryData(["snapshot"], …)` en `onMutate`, rollback en `onError`, `invalidateQueries` en `onSettled`.
- **Crear items:** `src/features/routines/mutations.ts` → `useItemMutations().createItem(input: NewItemInput, tags)` (resuelve tags primero).
- **Cliente HTTP:** `packages/api-client/src/client.ts` (Bearer + `X-Auth-Mode: token`, maneja 401). Base URL de `EXPO_PUBLIC_API_URL`.
- **Auth:** `src/auth/AuthContext.tsx` + `expo-secure-store` (key `recallyah.auth-token`).

---

## 🎨 Diseño del asistente IA — spec del web para CALCAR

> Fuente de verdad: `frontend/src/features/assistant/components/ChatSheet.tsx` +
> `frontend/src/index.css` (líneas 3717–3919) + `frontend/public/chatbot-icon.png`.
> El comportamiento ya se calcó; **el diseño visual NO** — esta sección es el spec.

### El ícono (trigger)
`chatbot-icon.png`: un **swirl verde** (espiral con 3 puntitos arriba, tipo cola
de camaleón / burbuja de voz), degradé verde menta. **Hay que copiar ese PNG** a
`apps/mobile/assets/` y usarlo dentro del botón (llena el círculo, `object-fit:
cover`). No es un ícono de "sparkles" ni de robot.

### Mapeo de variables CSS (web) → tokens del tema (móvil)
| CSS web | Token móvil |
|---|---|
| `--surface` | `t.colors.surface` |
| `--surface-2` | `t.colors.surface2` |
| `--line` | `t.colors.border` |
| `--ink` | `t.colors.text` |
| `--ink-soft` | `t.colors.textSoft` |
| `--ink-faint` | `t.colors.textFaint` |
| `--accent` | `t.colors.accent` |
| `--on-accent` | `t.colors.onAccent` |
| `--danger-soft` / `--danger-text` | `t.colors.dangerSoft` / `t.colors.dangerText` |
| `--radius-lg` / `--radius-pill` / `--radius-full` | `t.radius.lg` / `.pill` / `.full` |
| `--shadow-pop` / `--shadow-1` / `--shadow-2` | `t.shadow.pop` / `.card` / `.raised` |

### Spec por elemento (medidas exactas del web)

**1. Trigger (`.chat-trigger`)** — ⚠️ el más distinto de lo que hice
- Fijo **ARRIBA A LA DERECHA** (`right: 14px`, `top: 12px + safe-area-top`), **no** un FAB abajo.
- Círculo **42×42**, `border-radius: full`, `background: surface`, `border: 1px line`, `overflow: hidden`, `box-shadow: shadow-1`.
- Adentro va el **PNG del swirl** llenando el círculo (`object-fit: cover`).
- z-index alto (35). Al lado (a su izquierda, `right: 64px`) va el botón "Pro" cuando exista.

**2. Backdrop (`.chat-backdrop`)** — `rgba(0,0,0,0.45)`, hoja pegada abajo. ✓ (el `BottomSheet` móvil ya lo hace).

**3. Hoja (`.chat-sheet`)**
- **Alto FIJO `45dvh`** (≈45% del alto de pantalla) — **NO** crece al escribir/enfocar.
- `background: surface`, **`border-top: 2.5px solid accent`** (borde superior de color acento, no gris) — detalle clave del look.
- Esquinas superiores `radius-lg`, `box-shadow: pop`, `flex-column`, `overflow: hidden`.

**4. Handle (`.chat-handle`)** — pill **42×5**, color `line`, centrado, margen `8px auto 4px`. ✓ (el grip del BottomSheet ya es 42×5).

**5. Cuerpo + saludo (`.chat-body` / `.chat-greeting`)**
- El saludo va **CENTRADO vertical y horizontalmente** en el medio de la hoja (`margin: auto`).
- **`font-size: 30px`, `font-weight: 700`** (→ `brandFonts.h700`), `color: ink`, `text-align: center`, `padding: 16px`.

**6. Error (`.chat-error`)** — pill centrado, `background: danger-soft`, `color: danger-text`, `13px`, `600`, `radius`, `padding: 8px 14px`.

**7. Barra de input (`.chat-input`)** — es UNA sola pill que envuelve los 3 controles
- Contenedor: `flex-row`, `align-items: center`, `gap: 8`, `bg: surface-2`, `border: 1px line`, **`border-radius: pill`**, `padding: 6px 6px 6px 14px`, margen `8px 14px + safe-area-bottom`.
- Dentro, en fila: **[ campo de texto | botón onda | botón enviar ]**.

**8. Campo (`.chat-field`)** — `flex: 1`, `background: transparent`, sin borde, `font-size: 15px`, `color: ink`, placeholder `ink-faint`. Placeholder: **“Decí qué hábito o rutina crear…”**.

**9. Botón de VOZ = onda de audio (`.chat-wave`)** — ⚠️ NO es un micrófono
- **5 barras verticales** dibujadas a mano, `width: 3px`, `gap: 2.5px`, `background: ink-soft`, dentro de un `38×38`.
- Alturas: **[6, 12, 9, 14, 8] px** (spans 1–5).
- Grabando (`.recording`): cada barra anima `scaleY 0.5 ↔ 1.4` (`chatWave 0.7s ease-in-out infinite`) con delays escalonados `0.12s` por barra.
- Solo se muestra si existe SpeechRecognition. En RN → **fase 2** (`expo-speech-recognition`); replicar la onda con reanimated.

**10. Botón enviar (`.chat-send`)** — círculo **38×38** (no 52), `background: accent`, ícono `ArrowUp` en `on-accent`, `disabled → opacity 0.4`. **Plano** (sin el "lip" de sombra inferior de los otros botones sticker).

### ✅ APLICADO (2026-07-09) — diseño calcado del web
Los 8 puntos ya se corrigieron:
1. ✅ **Trigger**: botón circular **arriba-derecha con el PNG del swirl**, global en todas las tabs (`Assistant.tsx` montado en `app/(tabs)/_layout.tsx`). Se copió `chatbot-icon.png` a `assets/`.
2. ✅ **Alto de la hoja**: fijo **45%** (`BottomSheet` con prop `heightPct={0.45}`).
3. ✅ **Borde superior acento**: `BottomSheet` con prop `accentBorder` → `border-top 2.5px accent`.
4. ✅ **Saludo**: 30px, centrado en el medio.
5. ✅ **Input**: una sola pill `[campo · onda · enviar]`.
6. ✅ **Voz**: onda de 5 barras (alturas 6·12·9·14·8). Diseño listo; al tocar avisa "llega pronto" (dictado real = fase 2).
7. ✅ **Enviar**: 38px plano.
8. ✅ **Error**: pill con fondo `danger-soft`.

Archivos: `src/features/assistant/{Assistant,AssistantSheet,api}.tsx/.ts`, `src/shell/BottomSheet.tsx` (props nuevas), `app/(tabs)/_layout.tsx` (mount global), `assets/chatbot-icon.png`.
Pendiente fase 2: dictado por voz real con `expo-speech-recognition` (requiere recompilar el dev build).
