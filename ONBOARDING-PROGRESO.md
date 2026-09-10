# Onboarding + barra a 3 meses — handoff

Fecha: 2026-09-10  
Para continuar en **otra ventana** de Cursor (esta se está cargando).

## Ramas (no mezclar)

| Qué | Rama base | PR | Branch |
|---|---|---|---|
| App móvil (Expo) | `scaffold/monorepo-mobile` | [#3](https://github.com/oscarwuwu2007/recallyah/pull/3) | `cursor/onboarding-mobile-206e` |
| Backend oficial (José) | `mejoras-fase-1-3` | [#4](https://github.com/oscarwuwu2007/recallyah/pull/4) | `cursor/onboarding-backend-206e` |
| Landing / www | `mejoras-fase-1-3` | [#1](https://github.com/oscarwuwu2007/recallyah/pull/1) | `cursor/landing-app-downloads-9967` |
| Ads iOS | `scaffold/monorepo-mobile` | [#2](https://github.com/oscarwuwu2007/recallyah/pull/2) | no tocar |

- Vercel publica `frontend/` desde **`mejoras-fase-1-3`**. Los PR móviles deben **saltar** Vercel (`frontend/vercel.json` con `ignoreCommand` si existe `apps/mobile`).
- No mezclar el `vercel.json` de la landing (`app-ads.txt`) con el skip del monorepo.
- El CI `frontend` que falla en #3 es la **copia vieja** de la web en el scaffold. No “arreglarla” reescribiendo esa web. El eslint de www ya está en el PR #1.
- `WIDGETS_ENABLED` se queda en `false`.
- No reimplementar hábitos / timer / `POST /completions/set`. Ya está en `mejoras-fase-1-3`.

## RevenueCat (no tocar las keys del cliente)

En el **móvil** no cambiar:

- `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`
- `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`
- `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_PRO`
- Offerings `default` (Pro) y `gcoins`

Eso vive en `apps/mobile/eas.json` y `apps/mobile/src/features/revenuecat/config.ts`.

En el **server** (José), la variable de la vez pasada sigue siendo:

```
REVENUECAT_WEBHOOK_AUTH_HEADER
```

Instrucciones viejas (cronómetro, commit `b59541f`, esa variable):  
`deploy/PARA-JOSE-HABITOS-CRONOMETRO.md` en la rama `mejoras-fase-1-3`. **No cambiar ese SHA.**

Onboarding **no** pide otra variable de RevenueCat. Solo otra migración JSON: ver `deploy/PARA-JOSE-ONBOARDING.md` en el PR #4.

## Qué quedó implementado

1. Cuestionario 6 pasos (sin IA). IDs en español; UI en es / en / fr / de / pt-BR.
2. Tras login, si `onboardingProfile === null` → `/onboarding`. **También usuarios viejos** (después del migrate el JSON nace `null`).
3. Si el backend **no manda** el campo (API vieja), no se fuerza el cuestionario.
4. Paso 6: **no borra ni reemplaza** hábitos. `nextOrder = active.length + sessionCreated`. Quien ya tiene lista ve “Sumá hábitos si querés”; puede agregar, crear la suya o seguir. Mientras carga `/data` no se asume lista vacía (copy de carga). Si un sugerido ya existe (mismo texto), se marca “Agregado”.
5. Barra 90 días + bandera roja + frase distinta cada semana + sonido check (respeta mute).
6. Al llegar: 6 mensajes de bandera; después “¿Cuál es tu próxima fecha?” (15 / 30 / 3 meses / 6 meses / 1 año). La barra se reinicia (`cicloInicio` + `cicloDias` en el mismo JSON).
7. CreateSheet del timer se mantiene (defaults + `onSaved` + `preferredTagColors`).

## Mapeo: ¿rompimos algo?

| Superficie | ¿Tocada? | Estado |
|---|---|---|
| Timer / `completions.set` / un timer por user | No (solo prefills del sheet) | Igual |
| RevenueCat / tienda / Pro | No | Igual |
| Ads / AdMob | No | Igual |
| Widgets | No (`WIDGETS_ENABLED=false`) | Igual |
| Gecko toasts / push | No | Igual |
| Hábitos de cuentas existentes | No se archivan ni se pisan | Se sugieren extras, opcionales |
| Landing www | Es el PR #1, otra rama | No mezclar |
| Web CI en #3 | Fallo viejo del scaffold | Ignorar / no reescribir |

## Orden de merge

1. José: deploy de cronómetro si aún no está (`PARA-JOSE-HABITOS-CRONOMETRO.md`, SHA `b59541f`).
2. Merge **#4** → `mejoras-fase-1-3` → José: `cd backend && npx prisma migrate deploy` (migración `20260910040000_user_onboarding_profile`).
3. Merge **#3** → `scaffold/monorepo-mobile` (después del backend, si no el PATCH con `cicloDias` da 400).
4. Merge **#1** cuando quieran que www muestre App Store / Play.

## Prompt para la otra ventana

```
Seguimos Recallyah (repo oscarwuwu2007/recallyah).

Leé ONBOARDING-PROGRESO.md (raíz) y no mezcles ramas:
- móvil = scaffold/monorepo-mobile / PR #3 / cursor/onboarding-mobile-206e
- backend = mejoras-fase-1-3 / PR #4 / cursor/onboarding-backend-206e
- landing = mejoras-fase-1-3 / PR #1

No toques RevenueCat (EXPO_PUBLIC_REVENUECAT_* ni REVENUECAT_WEBHOOK_AUTH_HEADER
salvo el deploy de José). No toques widgets, ads, ni el timer.
No reescribas la web del scaffold para “arreglar” el CI frontend.

Onboarding: sale también a cuentas viejas (perfil null). Sus hábitos se quedan;
el paso 6 solo sugiere sumar.

Si José aún no migró: cd backend && npx prisma migrate deploy
después de mergear #4.
```
