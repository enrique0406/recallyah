# Para José — onboarding (después del cronómetro)

Esto es **otro** deploy, no el del cronómetro. El de hábitos/timer +
`REVENUECAT_WEBHOOK_AUTH_HEADER` sigue en `PARA-JOSE-HABITOS-CRONOMETRO.md`
(commit `b59541f`). No pises ese SHA.

Cuando se mergee el PR #4 a `mejoras-fase-1-3`:

## Copiá y pegá

```
Rama: mejoras-fase-1-3

Variable nueva: NINGUNA
(no toques REVENUECAT_WEBHOOK_AUTH_HEADER ni JWT_SECRET)

Migración nueva:
20260910040000_user_onboarding_profile
```

## Pasos

```bash
cd ~/recallyah
git fetch origin
git checkout mejoras-fase-1-3
git pull --ff-only origin mejoras-fase-1-3

cd ~/recallyah/backend
npx prisma migrate status
npm run prisma:deploy
cd ..
pm2 restart recallyah-api --update-env
```

Si `--ff-only` o `migrate status` hablan de drift: pará.

## Qué entra

- Columna `User.onboardingProfile` (JSON, nullable).
- Cuentas viejas quedan en `null` → la app les muestra el cuestionario.
- No borra items ni completions.
- Campos opcionales después: `cicloInicio`, `cicloDias` (misma columna JSON).
