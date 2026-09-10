# Para José — deploy del backend (hábitos / cronómetro)

Oscar no puede deployar el servidor. Esto es lo que hay que hacer en el VPS.

## Copiá y pegá

```
Rama: mejoras-fase-1-3
Commit: 2d7b558efe644ece0ec2435904416e04d53d5580

NO hay variables nuevas. No toques el .env.

Migración nueva (obligatoria):
20260910030000_rep_duration_and_timer
```

## Comandos

```bash
cd ~/recallyah
git rev-parse --short HEAD          # anotá este hash por si hay que volver
git fetch origin
git checkout mejoras-fase-1-3
git pull --ff-only origin mejoras-fase-1-3

cd backend
npm ci
npm run build
npx prisma migrate status           # tiene que listar 20260910030000 como pendiente
npm run prisma:deploy               # = prisma migrate deploy
cd ..
pm2 restart recallyah-api --update-env
pm2 logs recallyah-api --lines 50   # que levante sin errores
```

Si `git pull --ff-only` falla: pará y avisá. No fuerces merge.

Si `prisma migrate status` habla de drift o una migración fallida: pará. No sigas.

## Qué cambia (sin env nuevo)

- `items.repDurationMin` — minutos opcionales por repetición
- `completions.timerEndsAt` — cronómetro en curso
- `POST /api/completions/set` ahora acepta `timerEndsAt` (la web sigue mandando solo `count`, igual que antes)
- `GET /api/data` cierra cronómetros vencidos y suma la repetición aunque el celular no haya reabierto la app
- Un solo cronómetro por usuario: el segundo arranque responde **409** `{ code: "timer-active" }`

## Comprobar que tomó

```bash
curl -s https://api.recallyah.com/api/health
# esperado: {"status":"ok","db":"ok",...}

curl -s -o /nul -w "%{http_code}" -X POST https://api.recallyah.com/api/completions/set
# esperado: 401  (la ruta existe). 404 = el proceso no arrancó el código nuevo.
```

No hace falta tocar RevenueCat ni ninguna otra variable. La última vez `REVENUECAT_WEBHOOK_AUTH_HEADER` no hizo falta para esto y no hay que volver a intentarla acá.
