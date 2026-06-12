# AUDIT.md — Recallyah

> Mapeo y auditoría de solo-lectura. **No se modificó ningún archivo de código.**
> Fecha: 2026-06-10 · Stack: Frontend React 19 + Vite + Zustand · Backend NestJS (hexagonal) + Prisma + MySQL.
> Este documento es la base para decidir el plan de los próximos días.

## TL;DR — qué atacar primero

| # | Acción | Severidad | Esfuerzo |
|---|--------|-----------|----------|
| 1 | **Rotar las 3 claves vivas que están en `backend/.env`** (JWT_SECRET, OPENAI_API_KEY, BREVO_API_KEY) | 🔴 Crítico | Bajo |
| 2 | Acotar el parámetro `?span` en `/metrics/item/:id` (DoS por loop sin límite) | 🟠 Medio | Bajo |
| 3 | Cerrar gaps de pulido del MVP (reminders sin permiso, asistente que no conversa, plan limits no enforced) | 🟡 Medio | Medio |
| 4 | Arreglar layouts de escritorio que desperdician espacio (tag-grid, PetZone, banda tablet 768–1023) | 🟡 Bajo | Medio |
| 5 | Limpiar código muerto (App.css, MarkdownLite, CSS `.assist-*`/`.chat-*`, deps fantasma) | 🟢 Bajo | Bajo |

**La buena noticia:** la arquitectura es sólida. Separación hexagonal limpia, **cero SQL crudo**, **ownership por usuario enforced en todos lados (no hay IDOR)**, IDs UUID generados en cliente, y un puerto `Repository` único que deja el camino mobile (PWA / Capacitor / local-first) muy bien posicionado.

---

## 1. Arquitectura general

### Backend (`backend/src`) — NestJS hexagonal
Cada módulo en `modules/<m>/` respeta el mismo split en 3 capas, con alta consistencia:
- `domain/` — entidades + *ports* de repositorio (interfaces + tokens DI, p.ej. `ITEM_REPOSITORY`).
- `application/` — use-cases que dependen del port, **no de Prisma**.
- `infrastructure/http/` — controller + DTOs · `infrastructure/persistence/` — repo Prisma que implementa el port + mapper.

`core/` aloja transversales (`all-exceptions.filter.ts`, `health.controller.ts`, `domain/dates.ts`, `domain/types.ts`). `shared/` aloja `auth/` (guard JWT, decorator, módulo) y `prisma/`. `email/` es módulo global aparte.

**Módulos:** `auth` (email+password bcrypt + Google ID-token, JWT en cookie httpOnly, reset/verify/logout-all vía `tokenVersion`) · `items` (CRUD hábitos/rutinas) · `completions` (toggle por item/día) · `notes` · `tags` (cap free de 5) · `pet` (gecko virtual, incubación + hatch server-authoritative) · `app-days` (días distintos que abrió la app) · `metrics` (streaks/heatmap, funciones puras) · `ai` (proxy OpenAI que extrae hábitos de texto libre) · `data` (snapshot agregado) · `whitelist` (waitlist pública) · `email` (Brevo) · `health`.

**Patrón de estado global:** `GET /api/data` → `GetSnapshotUseCase` hace `Promise.all` sobre las 6 listas (items, completions, notes, pet, appDays, tags) y devuelve un `SnapshotDto` con la forma exacta del `DataSnapshot` del frontend. Es la **única lectura masiva**; todo lo demás son mutaciones granulares REST.

**Inventario de endpoints** (prefijo global `/api`, `main.ts:32`). Throttler global 200/60s; rutas de auth a 10/60s; AI a 20/60s.

| Método | Path | Auth | DTO |
|---|---|---|---|
| GET | /health | público (`@SkipThrottle`) | — |
| POST | /auth/register · /login · /google · /forgot-password · /reset-password · /verify-email · /logout | público (10/60s) | sí (class-validator) |
| GET | /auth/me · POST /auth/logout-all | JwtAuthGuard | — |
| POST/PATCH/PUT | /items · /items/reorder · /items/:id · /items/:id/archive · /items/:id/tags | JwtAuthGuard | sí |
| POST | /completions/toggle | JwtAuthGuard | sí |
| POST/PATCH/DELETE | /notes · /notes/:id · /notes/:id/pin | JwtAuthGuard | sí |
| GET/POST/PATCH/DELETE | /tags · /tags/:id | JwtAuthGuard | sí |
| GET/POST | /pet · /pet/hatch | JwtAuthGuard | sí |
| POST | /app-days/touch | JwtAuthGuard | sí |
| GET | /metrics/item/:id | JwtAuthGuard | `?span` ParseIntPipe (default 90) ⚠️ sin Min/Max |
| POST | /ai/extract | JwtAuthGuard (20/60s) | sí |
| GET | /data | JwtAuthGuard | — |
| POST/GET | /whitelist · /whitelist/count | público (10/60s) | sí |

### Frontend (`frontend/src`) — React 19 + Vite + Zustand
Feature-first: `app/` (App + shell mobile/desktop), `features/<feature>/{screens,components,hooks}` (auth, routines, habits, notes, calendar, config, legal, landing, assistant), `data/` (cliente API, stores, theme, sound, AI, auth, reminders), `domain/` (lógica pura + tipos + 2 tests vitest), `shared/ui`, `assets/pet` (árbol de sprites enorme).

**Comunicación con backend** — `data/http.ts`: un único `apiFetch<T>` sobre `fetch` (no axios).
- **Base URL** (`resolveBase()`): `VITE_API_URL` → si no, `/api` (proxy Vite a `localhost:8787`) → si no, `http://<hostname>:8787/api` (puerto LAN hardcodeado).
- **Sesión = cookie httpOnly, NO un JWT en JS.** Cada request manda `credentials:'include'`. `data/auth.ts` solo cachea el objeto user; la identidad se re-hidrata vía `/auth/me`.
- **401** dispara un evento `recallyah:unauthorized` que limpia user, resetea el store y navega al landing.

**Stores Zustand** (3, con `create` plano, **sin `persist` salvo theme/sound**):
1. `data/store.ts` `useStore` — items, completions, notes, pet, appDays, `hydrated`. Updates **optimistas + sync al server**; on failure → toast + `scheduleResync()` (re-hidrata, **descarta** el cambio fallido).
2. `data/tagStore.ts` `useTags` — tags (máx 5). Optimista con `track()` que **sí revierte** on failure.
3. `data/theme.ts` `useTheme` — único store que persiste (localStorage `recallyah:theme`).

**Flujo de datos = una sola hidratación por snapshot** (`useStore.hydrate()` → `GET /data`), luego mutaciones REST granulares. **No hay cache local de dominio: la app requiere red** (offline → pantalla "Sin conexión").

**Routing** — react-router-dom v7, dos capas (gate de auth en `main.tsx`; rutas in-app en `App.tsx`). ⚠️ `App.tsx:27-29` fuerza `navigate('/')` en cada montaje → recargar en `/habitos` o `/config` rebota a Rutinas (sin deep-linking).

---

## 2. Inventario de funcionalidades

| Feature | Estado | Notas |
|---|---|---|
| Auth (login/register/Google/forgot/reset/verify/logout-all) | ✅ Completo | Google Identity Services, gate de términos en signup. |
| Rutinas / items | ✅ Completo | 5 lentes (Hoy/Semana/Horario/Libre/#tags), CreateSheet completo, swipe, reorder long-press, templates. |
| Hábitos / streaks | ✅ Completo | Progress ring, tendencia semanal, heatmaps 30/90d con edición de celda. |
| Notas | ✅ Completo | Editor TipTap, "espacio 3D" parallax en desktop, lista agrupada + swipe-delete+undo en mobile. |
| Tags | ✅ Completo | Máx 5, colores únicos, usado en rutinas/hábitos/calendario. |
| Completions / métricas | ✅ Completo | `domain/metrics.ts` + `/metrics/item/:id` con fallback local. |
| Mascota virtual (gecko/huevo) | ✅ Completo y elaborado | Incubación 3 días, hatch server-authoritative, 3 tipos × 3 fases (270 pts c/u), colección, animaciones. |
| Calendario | ✅ Completo | Grid mensual, "ríos de fuego", proyección recurrente, filtro por tag, layout 2-col desktop. |
| Settings / Theme | ✅ Completo | Perfil, modo light/dark/system + 10 acentos, sonido, sesiones. |
| Whitelist / waitlist | ✅ Completo | `POST /whitelist` con manejo 409/400/429. |
| **AI extracción (voz/texto)** | 🟡 A medias | `ChatSheet` + `/ai/extract` **extrae y crea items, pero NO conversa** pese a la UI estilo chat. El CSS conversacional (`.chat-msg/.chat-card/.chat-thread/.chat-done`) **está construido pero sin usar**. |
| **Reminders** | 🟡 A medias | Solo `Notification` in-app, dispara **solo con la pestaña abierta** y **nunca pide permiso** (`reminders.ts:32` retorna si no está ya 'granted') → para la mayoría no hace nada. Sin push/SW. |
| **Onboarding** | 🔴 Esbozado | No hay onboarding dedicado; lo sustituyen el empty-state de templates + el asistente que auto-abre. |
| **Plan limits** (landing promete 3 rutinas/10 hábitos free) | 🔴 No existe | No se enforce ni en frontend ni en backend. |

---

## 3. Auditoría de seguridad (solo listar y priorizar)

### 🔴 CRÍTICO
- **Secretos vivos en `backend/.env` (en el working tree).** Contiene `JWT_SECRET` real, una `OPENAI_API_KEY` `sk-proj-…` **viva y facturable**, y una `BREVO_API_KEY` `xkeysib-…` **viva** (puede enviar correo como tu dominio). El archivo **NO está en git** (`.gitignore:15-19` y `.dockerignore` lo cubren, `git ls-files | grep env` solo devuelve los `.env.example`), pero las claves quedaron expuestas en disco/tooling. **Tratar como comprometidas y rotar las 3 ya.** `.env.example` usa placeholders correctos.

### 🟠 MEDIO
- **DoS por `?span` sin límite** — `metrics.controller.ts:24` usa `ParseIntPipe` sin `Min`/`Max`; fluye a `heatmap()` que itera `span` veces. Un usuario autenticado con `?span=1000000000` fuerza un loop de mil millones → agotamiento CPU/memoria. Acotar (p.ej. 1–730).

### 🟡 BAJO
- **Password hashing**: `bcryptjs` (JS puro) con cost **10** (`auth.service.ts:59,139`). Funciona, pero para 2026 conviene `bcrypt` nativo/argon2 y rounds ≥ 12. Largo capado 8–72 (correcto por truncación de bcrypt).
- **`forbidNonWhitelisted` NO seteado** (`main.ts:34`): propiedades desconocidas se descartan en silencio en vez de rechazar con 400. `whitelist:true, transform:true` sí están.
- **JWT de 7 días sin refresh** — token robado vale 7 días salvo `logout-all`. Hay revocación real vía `tokenVersion` (lookup a DB por request). Aceptable.
- **CORS** (`main.ts:45-56`): no es wildcard, pero el regex permite **cualquier** origen de LAN privada (10./172.16-31./192.168./`*.local`) con `credentials:true`. OK para "acceder desde otro dispositivo en mi red", pero más amplio que la allow-list configurada.
- **Cookie/CSRF**: defensa de CSRF descansa solo en `sameSite:'lax'` (no hay token CSRF) + el fallback `Authorization: Bearer`. `secure` solo si `NODE_ENV=production`. helmet **sí** habilitado.
- **Validación laxa en algunos strings**: `CreateItemDto.tag`, `CreateNoteDto.tag`, `CreateTagDto.name`, `CreateItemDto.id/createdAt` sin `@MaxLength`/formato — inconsistente con los bounds cuidados de otros campos.
- **Enumeración**: `POST /whitelist` devuelve 409 revelando si un email ya está inscrito. Verificación de email **no se enforce** en login (por diseño).

### ✅ Bien resuelto (confirmado)
- **Inyección SQL/NoSQL**: cero. `grep` de `$queryRaw|$executeRaw|*Unsafe` → **0 matches**. Todo acceso vía Prisma tipado.
- **IDOR / autorización**: **no se encontró IDOR.** Todos los controllers protegidos llevan `@UseGuards(JwtAuthGuard)` a nivel de clase, y cada repo filtra `where:{ id, userId }` o llama `ensureOwned()` antes de update/delete (items, notes, tags, completions, metrics). Los IDs los pone el cliente (UUID) pero siempre se sellan con el `userId` autenticado → no se puede sobrescribir fila ajena.
- **Rate limiting / fuerza bruta**: `@nestjs/throttler` global + auth a 10/60s. *Caveat*: es per-IP; verificar `trust proxy`/`X-Forwarded-For` detrás del reverse proxy para que no comparta key.
- **Prompt-injection (AI)**: bien — el prompt trata el texto del usuario como dato, `temperature:0`, structured output, `max_tokens:600`.
- **Fugas de error**: `AllExceptionsFilter` devuelve mensaje genérico en 5xx, loguea stack solo server-side.
- **Config fail-fast**: el server no arranca con `JWT_SECRET` placeholder/débil (`main.ts:10-21`).

---

## 4. Deuda técnica y bugs

**Backend**
- DTO inline `TouchDto` en `app-days.controller.ts:9-13` (rompe la convención `dto/`).
- `as unknown as JwtSignOptions` (`shared-auth.module.ts:21`) — cast hack para `expiresIn`.
- **Sin tests** (no hay `*.spec.ts`); las funciones puras de `metrics/domain/metrics.ts` son altamente testeables y están sin cubrir.
- Artefactos sueltos en `backend/`: `_server.log`, `test-brevo.mjs`, `scripts/migrate-legacy-tags.mjs` (one-off). `COPY . .` del Dockerfile los mete al build context (no al runtime, que copia solo `dist`).

**Frontend — código muerto**
- `src/App.css` = **CSS template default de Vite**, no se importa en ningún lado.
- `src/shared/ui/MarkdownLite.tsx` = definido, **nunca importado** (las notas usan TipTap). Su CSS `.md` también muerto.
- CSS `.assist-*` (~190 líneas, index.css 3533-3723) sin componente que lo use.
- CSS conversacional `.chat-*` sin usar (ver feature AI).
- Deps fantasma en frontend `package.json`: `cors`, `express`, `dotenv` (sobras del monolito, una SPA estática no los usa).

**Frontend — redundancia / inconsistencia / bugs**
- Dos componentes de nav (`TabBar` + `DesktopShell`) ambos renderizados, duplican el array `NAV`/`TABS`.
- `byTime()` duplicado verbatim en `RoutinesScreen.tsx:33` y `CalendarScreen.tsx:83`.
- Manejo de error inconsistente: `useStore` no revierte on failure (solo resync), `useTags` sí; `store.hatchPet` solo `console.warn`, sin `notifyError`.
- `note.tag` tiene dos fuentes (legacy `n.tag` + hashtags del body); el comentario en `CalendarScreen.tsx:185` dice "ya no se usa" pero `NoteDetailScreen`/`NotesScreen` aún lo escriben.
- Redirección forzada doble a `/` (`main.tsx` Root + `App.tsx:27-29`).
- El asistente **auto-abre en cada entrada** (`ChatSheet.tsx:108-110`) — agresivo.
- Hardcodes: puerto `8787` (`http.ts:16`); **HMR host `192.168.100.77`** (`vite.config.ts:34`, hay que editarlo a mano si cambia el DHCP); presets de hora 08:00/16:00.
- Copy stale: `ConfigScreen.tsx:194` dice "hecho local-first" — contradice la arquitectura network-required actual.

---

## 5. Estado del MVP

**Está cerca.** El núcleo (auth, rutinas, hábitos, notas, tags, calendario, mascota, métricas, theme) está **completo y pulido**. Lo que falta para usuarios reales es sobre todo *cierre de bordes*, no features grandes:

1. **Rotar secretos** (bloqueante de seguridad, ver §3).
2. **Reminders no funcionan para casi nadie** — nunca pide permiso de notificaciones y solo dispara con la pestaña abierta. Para una app de hábitos, los recordatorios son核心; hoy son decorativos. Decidir: pedir permiso + notificación real, o quitar la promesa de la UI.
3. **El asistente promete chat y no conversa** — o se implementa el hilo conversacional (el CSS ya existe) o se rebaja la UI a "capturá un hábito por voz/texto" para no defraudar la expectativa.
4. **Plan limits no se enforce** — el landing promete límites del plan free que no existen en código. Definir si se enforzan o se ajusta el copy.
5. **Sin onboarding** — el primer uso cae directo a una pantalla potencialmente vacía; el empty-state de templates ayuda pero no guía. Riesgo de confusión en el primer minuto.
6. **Recarga = pierde la pantalla** (`App.tsx` rebota a `/`) — chocante si el usuario refresca en Hábitos o Config.
7. Copy contradictorio ("local-first") y asistente que se auto-abre cada vez restan pulido percibido.

---

## 6. Responsive / escritorio

La app es mobile-first: `.app-shell { max-width:480px }` → 940px a ≥768 → full-width a ≥1024. Se renderizan dos navs (`DesktopShell` sidebar + `TabBar`, oculto a ≥768). Problemas concretos en escritorio:

1. **`.tag-grid` (Rutinas → lente #tags)** — `repeat(2,1fr)` **sin override de desktop** (index.css 358-363). En pantallas anchas las 2 tarjetas de tag se estiran enormes. (`RoutinesScreen.tsx:152`)
2. **PetZone + `.progress-card` (Hábitos)** — a ≥1024 la *lista* de hábitos pasa a grid multi-columna, pero `PetZone` y `.progress-card` quedan full-width arriba con márgenes laterales en cero; en ultrawide se estiran mientras el gecko clampa a ~112px → tarjetas con mucho vacío. (`HabitsScreen.tsx:64,67`)
3. **Banda tablet 768–1023px** — el contenido se centra en una columna fija de `600px` dentro de un shell de 940px → gutters vacíos grandes en Rutinas/Hábitos/Config/Detalle-hábito. (Notas y Calendario tienen layout ancho propio, ok.)
4. **Grids de stats / detalle** capados a 720px a ≥1024, todo alineado a la izquierda → mucho whitespace a la derecha en monitores grandes.
5. **Calendario** solo recibe su layout 2-col a ≥1024; en 768–1023 usa el single-column mobile dentro de los 600px.

---

## 7. Estrategia móvil y velocidad

> Contexto: la app **no se lanza ahora** como móvil. Primero se valida la **web** con usuarios reales; la app móvil se deja preparada "por si acaso".

### (a) PWA — **prácticamente lista, ya es instalable**
`vite-plugin-pwa ^1.3.0` está **configurado completo** (`vite.config.ts:37-63`): `registerType:'autoUpdate'`, manifest completo (name, theme/bg, `standalone`, `portrait`, `start_url:'/'`, icons incl. maskable), SW generado en build prod, servido por nginx con `no-cache` para que el autoUpdate funcione.
- **Falta solo pulido de íconos:** el manifest referencia `favicon.svg` + `logo.png` 512, pero **no** el `public/logo192.png` que ya existe, el maskable apunta a un SVG (no ideal), no hay `apple-touch-icon` en `index.html` ni screenshots para la UI rica de instalación.
- **Offline real = ausente por diseño:** el SW precachea el build, pero la app requiere red para todos los datos (no hay cache local de dominio) → offline muestra "Sin conexión". Es instalable pero no usable offline.
- **Esfuerzo: mínimo.** Es el camino móvil más barato y ya funciona hoy.

### (b) Local-first SOLO en la app móvil (web va directo al server) — **factible, pero es el mayor esfuerzo de los tres**
La arquitectura actual es **explícitamente server-authoritative para escrituras** (comentado en `repository.ts`, `apiRepository.ts`, `repositoryInstance.ts`: "la app requiere internet, sin cache local").

**Lo que AYUDA (muy bien posicionado):**
- **Puerto/adaptador limpio:** `Repository` (`repository.ts:29-48`) es el único port; `ApiRepository` el único adapter, inyectado en un solo lugar (`repositoryInstance.ts`). Un `LocalFirstRepository` para mobile se enchufa **sin tocar stores ni UI** — selección de adapter por plataforma/build.
- **IDs UUID generados en cliente en todos lados** (`crypto.randomUUID()`; Prisma `@default(uuid())` String en **todos** los modelos, sin auto-increment) → elimina el problema más difícil del local-first: las creaciones offline sincronizan sin remapeo ni colisión.
- **Mutaciones ya optimistas** (Zustand primero, luego `sync(repository.xxx())`) → la forma ya mapea a un outbox.
- **Modelo de snapshot** (`/data` devuelve todo) → fácil de cachear y diffear.

**Lo que FALTA / DUELE:**
- **Zustand no persiste** (solo theme/sound); de hecho `main.tsx:63` *limpia* `recallyah:tags`. No hay store durable on-device → habría que sumar IndexedDB/SQLite.
- **No hay outbox/cola de mutaciones/retry.** Hoy el fallo **descarta** la escritura local y re-hidrata del server — lo opuesto a un outbox.
- **Sin resolución de conflictos:** el snapshot sobrescribe local en cada hidratación; `Completion` no tiene `updatedAt` (Item/Note sí). Habría que definir LWW por entidad.
- **Lógica server-authoritative que no corre offline:** `hatchPet`, `touchAppDay` dependen del server → reconciliar, no solo encolar.

**Esfuerzo: Medio-a-Grande (el más grande).** Construir: store local persistente (Dexie/IndexedDB o SQLite vía plugin Capacitor) + tabla outbox con secuencia + retry/backoff + motor de sync que reproduce el outbox al reconectar y **mergea** el snapshot (en vez de sobrescribir) + reglas de conflicto por entidad (LWW con `updatedAt` para Item/Note; especial para Completion/Pet/AppDay). Es **puramente aditivo y mobile-only** — la web mantiene `ApiRepository` intacto. Realistamente varias semanas para un motor robusto, pero **sin rearquitectura** de stores/UI.

### (c) Capacitor — **esfuerzo Bajo-a-Medio, sin bloqueantes**
La SPA estática (`frontend/dist`) calza muy bien con Capacitor. Trabajo necesario:
1. **Setup:** `@capacitor/core|cli|android|ios`, `capacitor.config.ts` (`webDir:'dist'`), `cap add android/ios`, build pasa a `vite build && cap sync`.
2. **API base URL (trabajo real principal):** Capacitor sirve desde `capacitor://localhost`, así que la derivación por hostname de `http.ts` se rompe → los builds móviles **deben** setear `VITE_API_URL` al backend público absoluto. La plumbing ya existe (se checa `VITE_API_URL` primero) → es config, no cirugía.
3. **Cookie auth (el borde más filoso):** auth es cookie httpOnly `sameSite:'lax'` + `credentials:'include'`. Desde `capacitor://localhost` a una API remota es **cross-site** → exige cookie `sameSite:'none'; secure` + HTTPS + WebView aceptando cookies de terceros (WKWebView de iOS es restrictivo). Probablemente fuerce cambiar la config de cookie del backend o pasar a token-en-header para el build móvil. **Es lo único que toca el backend/auth y necesita diseño.**
4. **Features de dispositivo (todas web-standard, fáciles de shimear):** `navigator.vibrate` → `@capacitor/haptics`; `Notification` in-app → `@capacitor/local-notifications` (recién ahí hay recordatorios reales); `SpeechRecognition` **no existe en WKWebView de iOS** → plugin de speech o degradación (la extracción AI es server-side, solo afecta el mic-to-text). No se usa cámara/fs/geo.
5. **Splash/icons** vía `@capacitor/assets`; desactivar el SW de PWA dentro del shell Capacitor (conflicto SW+WebView); manejar back button Android y safe-areas.

**Esfuerzo: Bajo-a-Medio para "compila + builds store-ready" (sin publicar).** El código web casi no cambia para renderizar nativo. Los dos items reales son (a) `VITE_API_URL` + **cookie/auth cross-origin** y (b) re-plumbing de haptics/notifications/speech. **Capacitor y el local-first (b) son independientes:** se puede shipear un wrap Capacitor que habla con el server como la web, y agregar el adapter local-first después, detrás del mismo `Repository` port.

> **React Native: fuera de alcance.** Solo como opción de muy largo plazo (sería rewrite total del frontend React/Vite/Zustand) — no justificado dado lo Capacitor-friendly que es este código.

---

## Anexo — orden sugerido para discutir el plan
1. **Día 1 (seguridad):** rotar las 3 claves · acotar `?span` · setear `forbidNonWhitelisted` · subir bcrypt rounds.
2. **Días 2-3 (MVP edges):** decidir reminders (permiso real vs quitar promesa) · asistente (conversar vs rebajar copy) · plan limits · onboarding mínimo · arreglar redirect forzado a `/`.
3. **Días 4-5 (desktop):** tag-grid, PetZone/progress-card, banda tablet 768–1023, whitespace de stats.
4. **Día 6 (limpieza):** borrar código/CSS/deps muertos · dedupe `byTime` · unificar fuente de `note.tag` · copy "local-first".
5. **Días 7-8 (PWA polish):** íconos 192/maskable PNG/apple-touch-icon/screenshots.
6. **Días 9-11 (preparar móvil "por si acaso"):** wrap Capacitor compilando (con la decisión de cookie/auth) → dejar builds Android/iOS listos; el local-first queda como fase posterior detrás del mismo port.
