# Handoff — ventana hábitos / cronómetro → ventana de `mejoras-fase-1-3`

Leé esto antes de tocar completions, items o el snapshot. El backend de producción **no** es la copia congelada del monorepo.

## Dónde vive cada cosa

| Qué | Rama | Repo / carpeta |
|---|---|---|
| App móvil (formulario, tags, freeze de IA, cronómetro, módulo Android) | `scaffold/monorepo-mobile` | `recallyah-mono` — commit `2a1443f` y lo que siga ahí |
| Backend que José despliega | **`mejoras-fase-1-3`** | worktree `C:\Users\david\recallyah` — **este** commit |

José hace `git checkout mejoras-fase-1-3` + `prisma migrate deploy` en el VPS. Si el timer queda solo en el mono, **nunca llega a producción**.

## Qué ya quedó en `mejoras-fase-1-3` (no lo reimplementes)

El `POST /api/completions/set` **ya existía** con `count`. No lo reemplaces por el de la copia vieja del mono.

Se agregó encima:

- `items.repDurationMin`
- `completions.timerEndsAt`
- migración `backend/prisma/migrations/20260910030000_rep_duration_and_timer/`
- `GET /api/data` llama `FinalizeExpiredTimersUseCase` (si el timer venció con la app cerrada, suma 1 y limpia)
- un solo timer futuro por usuario → **409** `{ code: "timer-active" }`
- el DTO de items acepta `repDurationMin` (si no, `forbidNonWhitelisted` tira 400 y el móvil no puede guardar la duración)

Detalle para José: `deploy/PARA-JOSE-HABITOS-CRONOMETRO.md`.

José **no desplegó** `3ed59fa`. Este pull incluye esa vez + el cronómetro. Hay que
poner **sí o sí** `REVENUECAT_WEBHOOK_AUTH_HEADER` en `backend/.env` (el mismo
valor en RevenueCat → Webhooks → Authorization header). El cronómetro en sí no
pide otra variable; la de RevenueCat es la que quedó pendiente.

## Qué NO se metió a propósito

En este worktree hay un montón de frontend / marketing / screenshots **sin commitear**. Eso es de tu ventana. **No** se mezcló con el commit del cronómetro: José no tiene que deployar capturas de Play Store.

Cuando termines tu lado:

1. `git pull --ff-only` (o rebase) sobre el commit de backend de hábitos/cronómetro. No lo reviertas.
2. Commiteá tu frontend/marketing/lo que sea **arriba** de esa rama.
3. Actualizá el SHA en `deploy/PARA-JOSE-HABITOS-CRONOMETRO.md` (línea `Commit:`) al HEAD nuevo.
4. Avisale a Oscar: ya puede mandarle a José ese MD y subir AAB + TestFlight desde `scaffold/monorepo-mobile`.

## Móvil (la otra rama)

No hace falta cherry-pick del formulario/timer al frontend web todavía. El web sigue mandando `{ itemId, day, count }` y eso sigue andando.

Widgets / Live Activities: **no**. `WIDGETS_ENABLED` se queda en false.
