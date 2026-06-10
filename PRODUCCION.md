# Recallyah — Qué falta para producción

> Auditoría del código a fecha **2026-06-09**. App local-first de rutinas, hábitos y notas.
> Monorepo: `frontend/` (React 19 · Vite · PWA · Zustand) + `backend/` (NestJS 11 · Prisma 6 · MySQL).
>
> **Aviso:** el `README.md` de la raíz está **desactualizado** (describe la app vieja "sin backend, sin IA, sin cuentas"). Hoy hay backend NestJS, auth nativo, IA (OpenAI) y MySQL. Hay que reescribirlo.

---

## TL;DR — Semáforo

| Área | Estado | Veredicto |
|---|---|---|
| Aislamiento de datos entre usuarios | 🟢 | Sólido y consistente (todo filtra por `userId`) |
| Auth (bcrypt, cookies httpOnly, CORS, Google) | 🟢 | Bien construido |
| Conexión de datos punta a punta (CRUD) | 🟡 | Conecta bien, pero **las escrituras fallan en silencio** |
| Local-first de **escritura** (offline) | 🔴 | No existe: toda mutación offline se pierde al recargar |
| Mascota de racha (gecko) | 🟡 | Camino feliz OK; regla de negocio no validada en server; no nace offline |
| Rate limiting / fuerza bruta en login | 🔴 | Ausente — **bloqueante** |
| Deploy (serving frontend, migraciones, env del API) | 🔴 | Sin definir — **bloqueante** |
| Tests / CI | 🔴 | Cero |
| Manejo de errores (UI + backend) | 🔴 | Sin toasts, sin ErrorBoundary, sin filtro global |
| PWA / offline de lectura | 🟢 | Instalable, service worker, cache de snapshot |

---

## 🔴 Bloqueantes (no salir a producción sin esto)

### 1. Commitear el trabajo y las migraciones
Todo el refactor (AI, tags, recordatorios, legal, borrado de `assistant`) y **2 migraciones** (`20260607220608_add_tags_item_tags`, `20260609230646_add_item_reminder`) están **sin commitear / untracked**. Un deploy desde otra copia no las tendría. La rama `main` solo tiene 3 commits.

### 2. Las escrituras fallan en silencio (riesgo de pérdida de datos)
Todas las mutaciones son optimistas *fire-and-forget*: si la red falla, solo se hace `console.warn`, **nunca se revierte ni se avisa** (`frontend/src/data/store.ts:16-19`, `tagStore.ts:29-31`). Peor aún: al rehidratar, el snapshot del server **sobrescribe** la cache local (`apiRepository.ts:21`), así que el cambio que nunca llegó al backend **desaparece** sin que el usuario lo sepa.
- **No hay cola de mutaciones / outbox / retry.** La app es local-first para *lectura* (fallback de snapshot cacheado) pero **no para escritura**.
- Casos visibles: completions que "se desmarcan solas" tras un corte de red; un ítem creado offline que se pierde.
- **Acción:** outbox persistente con reintento, o al menos rollback + toast de error en cada `sync()`.

### 3. Sin rate limiting en auth (fuerza bruta)
`POST /auth/login`, `/auth/register`, `/auth/google` aceptan intentos ilimitados (no hay `@nestjs/throttler`).
- **Acción:** añadir `@nestjs/throttler` con límite estricto en las rutas de auth. Extender a `POST /api/ai/extract` (gasto de tokens OpenAI). Ref: `backend/src/modules/auth/infrastructure/http/auth.controller.ts`.

### 4. Deploy del frontend y URL del API
- La base del API está **hardcodeada** `const BASE = '/api'` (`frontend/src/data/http.ts:6`); **no hay `VITE_API_URL`**. Solo funciona si front y back están en el **mismo origen** con un reverse-proxy que reenvíe `/api`.
- Combinado con la cookie `sameSite:'lax'` (`auth.controller.ts:82-88`), el auth **solo funciona same-origin**. Para dominios distintos haría falta `sameSite:'none'` + `secure` + `VITE_API_URL`.
- **No hay forma de servir el frontend en prod** (no Dockerfile/nginx; el `dist/` es un SPA estático). El script `frontend` `"server"` apunta a un `server/index.mjs` **inexistente** (residuo del monolito viejo).
- **Acción:** decidir topología (mismo dominio + proxy, o dominios separados + cookie `none` + `VITE_API_URL`), y añadir Dockerfile/nginx o host para el estático.

### 5. Migraciones y cliente Prisma en el pipeline
El único script es `prisma:migrate` = `prisma migrate dev` (**interactivo, solo dev**). No hay `prisma migrate deploy` ni `prisma generate` en build/deploy.
- **Acción:** `postinstall: prisma generate` y un paso `prisma migrate deploy` en el arranque de prod.

### 6. Backend sin filtro de excepciones global
No hay `ExceptionFilter`/`@Catch`/`useGlobalFilters`. Las respuestas de error no están normalizadas.
- **Acción:** filtro de excepciones global que devuelva un shape de error consistente y oculte internals.

### 7. Cero tests, cero CI
No existe ningún `*.spec.ts`/`*.test.ts` ni `.github/workflows`.
- **Acción:** al menos tests de los flujos críticos (auth, aislamiento por usuario, snapshot, toggle de completions, eclosión) y un CI que corra `tsc`, lint y tests.

### 8. Sin health check
No hay `/health`/`/healthz` (el módulo `metrics/` es de **producto**, no de observabilidad). Imposible para un balanceador/orquestador verificar el backend.
- **Acción:** endpoint de liveness/readiness (p. ej. `@nestjs/terminus`).

---

## 🟡 Importantes (mejorar antes de prod)

### Seguridad
- **Límites de tamaño ausentes** (riesgo de payloads abusivos / DoS):
  - `item.text` sin `@MaxLength` (`item.dto.ts:43`), `note.body` sin `@MaxLength` (`note.dto.ts`).
  - Arrays de batch sin `@ArrayMaxSize`: `CreateItemsDto.items`, `ReorderDto.orderedIds`, `SetItemTagsDto.tagIds`.
  - Límite global de body (bodyParser).
- **Sin `helmet`** (faltan `X-Content-Type-Options`, CSP, HSTS, etc.).
- **Validación de env al arrancar**: nada impide que `JWT_SECRET` quede con el placeholder de `.env.example`. Validar con Joi/`ConfigModule` que `JWT_SECRET`, `DATABASE_URL`, etc. existan y sean fuertes. Cambiar las credenciales triviales `recallyah:recallyah` del ejemplo.
- **Sesión: 7 días stateless sin revocación.** `logout` solo borra la cookie del navegador; un token robado sigue válido 7 días (`shared-auth.module.ts:20`, `auth.controller.ts:20`). Considerar access token corto + refresh, o `tokenVersion`.
- **Política de contraseña floja**: `MinLength(6)` sin `MaxLength` (`auth/dto/auth.dto.ts:8`). Subir mínimo y añadir `@MaxLength(72)`.
- `NODE_ENV=production` lo usa la cookie (`auth.controller.ts:82`) pero **no está en `.env.example`**.

> **Lo que YA está bien en seguridad (no tocar):** aislamiento multi-tenant completo (ningún query Prisma sin `userId`; patrón `ensureOwned` consistente, devuelve 404), todos los controllers con `JwtAuthGuard`, bcrypt, cookies `httpOnly`/`secure`/`sameSite`, `ValidationPipe` con `whitelist`, CORS restrictivo por `CORS_ORIGIN`, verificación correcta del ID token de Google, sin secretos commiteados, prompt de IA endurecido contra inyección, sin fuga de stack traces.

### Manejo de errores en la UI
- **No hay toast/snackbar/banner ni ErrorBoundary** en todo el frontend. El único error visible al usuario es el del chat de IA.
- `ValidationPipe` sin `forbidNonWhitelisted` (descarta campos extra en silencio en vez de rechazar).

### Observabilidad
- Sin logging estructurado (solo `Logger` de Nest en texto plano) y sin APM/monitoreo (Sentry/Prometheus).

### Deuda del modelo de datos (doble fuente de verdad en etiquetas)
- Conviven `item.tag` (string legado) e `item.tags[]` (sistema nuevo `item_tags`). El camino manual (TagPicker → `setItemTags`) usa el **nuevo**; el camino de **IA** escribe el **legado** (`ChatSheet.tsx:167-172`) y **no crea el Tag ni puebla `item.tags[]`**, así que las etiquetas que pone la IA **no se ven como chips ni tienen color**. Las notas usan otro `Note.tag` legado que **nunca se setea** (`store.ts:183-196`).
- Existe `backend/scripts/migrate-legacy-tags.mjs` (one-time, idempotente) para consolidar lo legado → `tags`/`item_tags`, pero se corre **a mano** y no está en ningún pipeline.
- **Acción:** unificar el camino de IA y de notas al sistema nuevo de tags; correr la migración legada una vez en prod y dejar constancia.

### `reorder` solo indexa el subconjunto visible
`RoutinesScreen.handleReorder` manda los ids de la lente visible; el server asigna `order = index` solo a esos (`prisma-item.repository.ts:73-82`), rompiendo la unicidad global de `order`. Hoy es cosmético; frágil si en el futuro se mezclan lentes por `order`.

---

## 📦 Conexión de datos — detalle

**Veredicto: la cadena CRUD conecta bien; el problema es la resiliencia ante fallos, no el cableado.**

✅ **Todo persiste y vuelve correctamente.** Cada campo de `Item` (`text/startTime/endTime/reminderTime/days/tag/tags/isHabit/target/order/archived/createdAt`) cruza intacto UI → store → `apiRepository` → controller → DTO (valida `HH:mm`) → mapper (aplana `target`→`targetType/Count/Days`) → Prisma → y de vuelta por el snapshot (`get-snapshot.use-case.ts`). **No hay campos huérfanos** (`reminderTime`, `endTime`, `tags`, `target` verificados).

✅ **Mapeo de endpoints completo:** los ~18 métodos de `apiRepository` + `/ai/extract` tienen su controller; no hay endpoint llamado sin implementar ni al revés.

✅ **El refactor quedó consistente:** sin imports colgando al `assistant` borrado; `ai/` y `tags/` registrados en `app.module.ts`; el módulo `ai/` es real (no stub), con structured outputs, anti prompt-injection y reintento 429/503.

✅ **Buenas decisiones:** ids generados en cliente y respetados por el server (sin colisión tras sync); `setTags` filtra tagIds ajenos (evita 500 por FK); unicidad `[itemId, day]` de completions y `eclosionado` con latch a nivel DB.

⚠️ **Riesgos:** sin rollback (ver Bloqueante #2); modelo optimista de completion por-presencia vs server por-flip sin reconciliación; IA desconectada del sistema de tags nuevo.

---

## 🦎 Mascota de racha (gecko) — detalle

**Cómo funciona hoy:** la UI deriva la etapa en vivo (`PetZone.tsx:52-56`): `egg` si días cumplidos < 3, `breaking` al llegar a `INCUBATION_DAYS = 3`, `born` si `pet.eclosionado`. Los "días cumplidos" = días distintos (`DayKey`) con al menos un `Completion` de un hábito (`domain/pet.ts:25-34`). Al terminar la animación de ruptura se llama a `hatchPet()` → `POST /pet/hatch`, que es **server-authoritative e idempotente**: elige el tipo, persiste `eclosionado/tipo/fase/nacidoEl`. El latch es irreversible y sobrevive a `reset()` local.

✅ **Lo que está bien:** latch robusto e idempotente (doble guarda front+back); contar días distintos hace que un hueco no rompa la incubación; assets completos (3 tipos × idle/inter × claro/oscuro) con carga perezosa, respeto a `prefers-reduced-motion` y pausa fuera de viewport; solo persiste lo mínimo (`díasIncubados` se deriva, no se guarda).

🔴 **Bugs / faltantes para prod:**
1. **No nace offline.** `hatchPet` (`store.ts:223-232`) solo setea el estado dentro del `.then()` del server; en `.catch` solo loguea. Si el backend está caído al terminar la incubación, `eclosionado` nunca pasa a `true` y **PetZone repite la animación de ruptura sin nacer**. Contradice la promesa local-first.
2. **La regla de incubación NO se valida en el server.** `HatchPetUseCase` no comprueba cuántos días cumplidos hay; `INCUBATION_DAYS` del backend (`pet.entity.ts:22`) está definido pero **nunca se usa**. Una llamada directa a `/pet/hatch` **eclosiona con 0 días**.
3. **El "día" es 100% local y manipulable.** `toDayKey` usa hora local; el server guarda el `DayKey` verbatim. Cambiar la fecha/zona del dispositivo permite fabricar días y acelerar la racha. Sin verificación server-side.
4. **Sesgo por género = código muerto.** `hatchPet()` se llama sin argumento y `Gender` no se guarda en el perfil; la rama por género nunca se ejecuta.
5. **Código muerto / duplicado:** `pickGeckoType` e `INCUBATION_DAYS` existen en front y back (uno activo, otro inerte) → riesgo de divergencia. `fase`, `puntos`, `nacidoEl` se persisten pero el front no los consume; el sistema de niveles/puntos es placeholder ("capa 2").
6. **Confusión de producto:** coexisten 3 nociones de "racha": incubación (días con hábito cumplido), `connectionStreak` (días abriendo la app, es lo que se muestra junto al gecko nacido) y `currentStreak` por hábito en `HabitsScreen`. Conviene unificar el lenguaje.

---

## ✅ Lo que ya está listo (no rehacer)

- **PWA** instalable con service worker, manifest completo y offline de lectura (cache de snapshot).
- **Arquitectura hexagonal** limpia en el backend (domain / application / infrastructure).
- **Auth** con cookie httpOnly, manejo de 401 → logout automático, Google Sign-In verificado server-side.
- **Aislamiento multi-tenant** completo y consistente.
- **Refactor AI/tags** funcional y cableado; sin imports rotos, sin `TODO`/`console.log` olvidados, sin `any` en el núcleo.
- **Validación de DTOs** con `whitelist` y formatos (`HH:mm`, días 0-6).

---

## Checklist priorizado

**Antes de exponer a usuarios reales (bloqueante):**
- [ ] Commitear refactor + las migraciones untracked *(acción de git; pendiente)*
- [x] Outbox/retry o rollback+toast para mutaciones → toast + **resync** al fallar (sin cache local, la app requiere internet)
- [x] `@nestjs/throttler` en `/auth/*` (+ `/ai/extract`)
- [x] Topología de deploy + `VITE_API_URL` (base del API derivada del host) + `0.0.0.0`/CORS LAN
- [x] Servir el frontend (Dockerfile + nginx + docker-compose) y borrar el script `server` roto
- [x] `prisma generate` (postinstall) + `prisma migrate deploy` (`deploy:prod`, Dockerfile)
- [x] Filtro de excepciones global en el backend
- [x] Health check (`GET /api/health`)
- [x] Validar env al arranque (`JWT_SECRET` fuerte) + documentar `NODE_ENV`
- [~] Gecko: eclosión offline-tolerante (reintenta al revisitar) · *validar incubación en el server: pendiente*
- [x] Tests mínimos (vitest, 17) + CI (GitHub Actions: lint/build/test)
- [x] Reescribir el `README.md` raíz

**Robustez / pulido (importante):**
- [x] `helmet`
- [x] `@MaxLength`/`@ArrayMaxSize` en DTOs (`text`, `body`, arrays de batch)
- [x] Toast/snackbar + ErrorBoundary en el frontend
- [~] Endurecida la política de contraseña (`MinLength 8` + `MaxLength 72`) · *revocación de sesión (`tokenVersion`): pendiente*
- [~] Logging: el filtro global loguea los 5xx · *APM/Sentry: pendiente*
- [x] Unificar etiquetas: la IA ahora crea el Tag y puebla `item.tags` (notas legadas: pendiente)
- [ ] Limpiar código muerto del gecko (`pickGeckoType` duplicado, `fase`/`puntos` sin uso)
- [ ] Definir el sistema de puntos/niveles del gecko (hoy en modo prueba) o quitarlo
- [ ] `reorder` global consistente

---

## Variables de entorno necesarias

**Backend** (`backend/.env`):
`DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `CORS_ORIGIN`, `GOOGLE_CLIENT_ID`, `OPENAI_API_KEY`, `OPENAI_MODEL`, **`NODE_ENV=production`** *(falta documentar en `.env.example`)*.

**Frontend** (`frontend/.env`):
`VITE_GOOGLE_CLIENT_ID`, y **`VITE_API_URL`** *(no existe aún; necesario si front y back van en dominios distintos)*.
