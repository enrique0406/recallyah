# Para José — deploy del backend

Oscar no puede deployar el servidor. La vez pasada este deploy **no se hizo**
(`3ed59fa` + `REVENUECAT_WEBHOOK_AUTH_HEADER`). Este pull trae eso **y** el
cronómetro de hábitos. Hay que hacer las dos cosas juntas.

## Copiá y pegá

```
Rama: mejoras-fase-1-3
Commit: 12324aff1e40b595f8b0b226b946562c8f405be9

Variable nueva (la de la vez pasada, no se llegó a poner):
REVENUECAT_WEBHOOK_AUTH_HEADER

Migración nueva (además de las que falten):
20260910030000_rep_duration_and_timer
```

## 1. Traer el código

```bash
cd ~/recallyah
git rev-parse --short HEAD          # anotá este hash por si hay que volver
git fetch origin
git checkout mejoras-fase-1-3
git pull --ff-only origin mejoras-fase-1-3
```

Si `--ff-only` falla: pará y avisá. No fuerces merge.

## 2. La variable (obligatoria)

En `backend/.env` agregá UNA línea. Generá el valor en el server:

```bash
openssl rand -hex 32
```

Pegá el resultado acá **y el mismo valor** en RevenueCat → Project → Webhooks →
Authorization header value:

```
REVENUECAT_WEBHOOK_AUTH_HEADER="el-hex-de-32-bytes"
```

Sin comillas raras, sin `Bearer `, sin espacios. Tiene que ser **exactamente**
el mismo string en el `.env` y en el dashboard de RevenueCat.

Si la línea queda vacía (`REVENUECAT_WEBHOOK_AUTH_HEADER=`), el webhook rechaza
todo (401) y Pro/gcoin no se acreditan.

No toques `JWT_SECRET`. No hace falta ninguna otra variable nueva para el cronómetro.

## 3. Build + migración + restart

```bash
cd ~/recallyah/backend
npm ci
npm run build
npx prisma migrate status
npm run prisma:deploy               # = prisma migrate deploy
cd ..
pm2 restart recallyah-api --update-env
pm2 logs recallyah-api --lines 50   # que levante sin errores
```

`--update-env` es lo que hace que PM2 lea el `.env` nuevo. Sin eso la variable
no entra aunque la hayas escrito.

Si `prisma migrate status` habla de drift o una migración fallida: pará. No sigas.

## Qué entra en este deploy

De la vez pasada (no se desplegó):

- webhook de RevenueCat; sin la variable, falla cerrado

De ahora (hábitos / cronómetro):

- `items.repDurationMin` y `completions.timerEndsAt`
- `POST /api/completions/set` acepta `timerEndsAt` (la web sigue mandando solo `count`)
- `GET /api/data` cierra cronómetros vencidos y suma la repetición
- un solo cronómetro por usuario → 409 `{ code: "timer-active" }`

## Comprobar

```bash
curl -s https://api.recallyah.com/api/health
# esperado: {"status":"ok","db":"ok",...}

curl -s -o /dev/null -w "%{http_code}\n" -X POST https://api.recallyah.com/api/completions/set
# esperado: 401  (la ruta existe). 404 = no tomó el código nuevo.
```
