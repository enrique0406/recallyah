# ⛔ ESTE BACKEND NO SE USA — ES UNA COPIA CONGELADA

**No edites, no despliegues y no corras nada de esta carpeta.**

El backend oficial vive en el otro worktree:

```
C:\Users\david\recallyah\backend      rama: mejoras-fase-1-3
```

Ese es el que se despliega a `api.recallyah.com` y el que consume la app móvil.

## Por qué esto sigue acá

`recallyah-mono` es un **git worktree del mismo repo** (`.git` apunta a
`recallyah/.git/worktrees/recallyah-mono`), en la rama `scaffold/monorepo-mobile`.
Esta carpeta es simplemente cómo se veía `backend/` cuando esa rama se bifurcó
(merge-base `dc9cdff`) y nunca más se tocó.

No se borra a propósito, por dos razones:

1. `scaffold/monorepo-mobile` todavía no está mergeada a ninguna rama. Si se
   borrara `backend/` acá, el merge a `main`/`mejoras-fase-1-3` registraría esa
   deleción y **se llevaría puesto el backend oficial**.
2. En esta rama todavía la referencian `.github/workflows/ci.yml:30`,
   `docker-compose.yml:25` y `README.md:21`. Borrarla los rompe.

## Qué tan atrás está (al 2026-07-18)

Último commit que la tocó: **2026-06-10**. Cero commits únicos — es un ancestro
puro del backend oficial, no tiene nada que rescatar.

```
git diff --stat scaffold/monorepo-mobile mejoras-fase-1-3 -- backend/
  124 files changed, 13031 insertions(+), 2448 deletions(-)
```

| | oficial (`recallyah`) | esta copia |
|---|---|---|
| Migraciones Prisma | 19 | **5** (última: 10-jun) |
| Módulos | 13 (incl. `billing`, `notifications`) | 11 |
| Archivos `.ts` en `src/` | 120 | 76 |
| Tests | 4 spec files | **ninguno** |
| Sentry, push (expo + web), cron, email | sí | no |
| Deploy de producción (PM2, Nginx, DEPLOY.md) | sí | no |

También le faltan `aiConsent`/`aiConsentAt`, `isPro`, `emailVerified` y el
resto del schema nuevo — o sea que el gate de consentimiento de IA que exigen
las tiendas **no existe en esta copia**.

## El plan de verdad

Terminar la migración a `apps/api/` (hoy un placeholder cuyo `dev` script solo
hace echo), tirando el código **desde `recallyah/backend`**, nunca desde acá.
Recién ahí se borra esta carpeta, en el mismo commit que actualice `ci.yml`,
`docker-compose.yml` y `README.md`.
