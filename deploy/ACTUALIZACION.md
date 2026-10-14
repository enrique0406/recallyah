# Actualización del backend en producción — 2026-07-28

> Esto **no** es el alta del servidor (eso es `DEPLOY.md`). Es actualizar un
> `api.recallyah.com` que **ya está corriendo** pero quedó viejo.

## Por qué

El backend desplegado es **anterior al 2026-06-10** (~43 commits atrás). Se
comprobó sondeando qué rutas existen, controlando contra el código local (varios
controladores no tienen `GET` raíz y darían 404 en ambos lados):

| Ruta | Producción | Significa |
|---|---|---|
| `/api/data`, `/api/pet`, `/api/auth/me` | 401 | existen |
| `/api/health`, `/api/tags`, `/api/coins`, `/api/store`, `/api/geckos`, `/api/divisas` | **404** | **no existen** |

`HealthController` y el módulo `tags` entraron juntos en `450d7fc` (2026-06-10).

Consecuencias, que es lo que rompe la app móvil:

1. **No emite el JWT en el body.** El soporte de `X-Auth-Mode: token` llegó en
   `3d76cee`, posterior a `450d7fc`. El login del backend viejo responde solo con
   la cookie httpOnly. Como `authResponseSchema` tiene `token` opcional, el móvil
   valida igual, guarda nada y se marca como logueado → toda request siguiente
   sale sin `Authorization` → 401 en todo. **Entra y no carga nada.**
2. **El `/data` viejo no valida.** No manda `tags` (ni raíz ni por item) ni
   `count` en completions; `dataSnapshotSchema` los exige → ZodError → snapshot
   descartado entero.

No hace falta un build nuevo de la app: **el build 6 de TestFlight empieza a
funcionar en cuanto el servidor se actualice.**

---

## Antes de tocar nada

- Rama a desplegar: **`mejoras-fase-1-3`** (todo pusheado, 0 commits pendientes).
- Repo: `https://github.com/oscarwuwu2007/recallyah.git`
- **NO cambies `JWT_SECRET`**: si lo rotás ahora, se caen todas las sesiones
  activas (web incluida). Rotalo aparte, si hace falta, no en este deploy.

### 0. Backup de la base — obligatorio

Las migraciones no se deshacen. Esto es lo único irreversible del deploy.

```bash
mysqldump -u recallyah -p --single-transaction --routines \
  recallyah_prod > ~/recallyah_prod_$(date +%F_%H%M).sql
ls -lh ~/recallyah_prod_*.sql   # que NO pese 0
```

---

## Deploy

### 1. Ver de dónde venís (para poder volver)

```bash
cd ~/recallyah
git rev-parse --short HEAD      # anotá este hash: es tu punto de rollback
pm2 list                        # recallyah-api debe estar 'online'
```

### 2. Traer el código

```bash
git fetch origin
git checkout mejoras-fase-1-3
git pull --ff-only origin mejoras-fase-1-3
```

Si `--ff-only` falla, hay commits locales en el server: **pará y avisá**, no
fuerces el merge.

### 3. Dependencias y build

```bash
cd backend
npm ci                # postinstall corre `prisma generate`
npm run build         # genera dist/main.js
```

### 4. Revisar `backend/.env`

El código nuevo lee variables que el `.env` viejo no tiene. **Ninguna hace
crashear el arranque** (todas se leen con `?? default`), así que el deploy no se
va a caer por esto — simplemente esas funciones no andan hasta que las cargues:

| Variable | Si falta | Cuándo la necesitás |
|---|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | push web silencioso | notificaciones del gecko en la web |
| `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_BUNDLE_ID` | no verifica compras iOS | cuando prendas el Pro pago |
| `GOOGLE_PLAY_SA_JSON`, `ANDROID_PACKAGE_NAME` | no verifica compras Android | ídem |
| `EXPO_ACCESS_TOKEN` | no salen los push nativos | push del gecko al celular |
| `ADS_ENABLED` | queda apagado | el ×2 por anuncio |
| `IAP_GCOIN_ENABLED`, `REVENUECAT_SECRET_KEY` | packs de gcoin apagados | tienda de divisas |

⚠️ **Trampa conocida — `AI_DAILY_LIMIT`:** o le ponés un número (`100`) o
**borrás la línea entera**. Si la dejás vacía (`AI_DAILY_LIMIT=`), los usuarios
Pro quedan con límite 0 de IA.

```bash
grep -n "AI_DAILY_LIMIT" .env    # que no quede vacía
```

### 5. Migraciones

Primero mirá qué va a correr, sin aplicar nada:

```bash
npx prisma migrate status
```

Deberían figurar como pendientes las de junio en adelante (`completion_count`,
`add_item_date`, `billing_and_freeze`, `coins_ledger`, `store_user_items`,
`tag_skin`, …). Hay **22 migraciones** en el repo.

Si `status` reporta *drift* o migraciones fallidas: **pará acá**. Ya tenés el
backup; hay que mirarlo antes de escribir.

```bash
npm run prisma:deploy     # = prisma migrate deploy
```

### 6. Reiniciar

El proceso ya existe, así que es `restart`, no `start`:

```bash
cd ~/recallyah
pm2 restart recallyah-api --update-env
pm2 logs recallyah-api --lines 50    # que levante sin errores
```

---

## Verificación post-deploy

Esta es la prueba de que el deploy realmente tomó. Desde **cualquier** máquina:

```bash
curl -s https://api.recallyah.com/api/health
# esperado: {"status":"ok","db":"ok","ts":"..."}   ← 200, y confirma que la DB responde

for r in tags coins store geckos divisas; do
  printf "%-10s " "$r"
  curl -s -o /dev/null -w "%{http_code}\n" "https://api.recallyah.com/api/$r"
done
# esperado: 401 en todas (existen y piden sesión). Un 404 = el deploy no tomó.
```

Después, en el iPhone con el **build 6 de TestFlight**:

1. Borrá la app (instalación limpia, para que el llavero arranque vacío).
2. Instalá desde TestFlight, creá cuenta nueva o entrá con la tuya.
3. Los datos tienen que cargar.

---

## Rollback

Si algo sale mal:

```bash
cd ~/recallyah
git checkout <hash-anotado-en-el-paso-1>
cd backend && npm ci && npm run build
cd .. && pm2 restart recallyah-api --update-env
```

⚠️ El código vuelve atrás, **la base no**. Las migraciones ya aplicadas siguen
aplicadas. El backend viejo convive con columnas de más sin problema (Prisma
selecciona columnas explícitas), pero si la base quedó mal, restaurá el dump:

```bash
mysql -u recallyah -p recallyah_prod < ~/recallyah_prod_<fecha>.sql
```

---

## Después de esto

Queda pendiente, sin relación con el deploy: dos hooks del móvil todavía piden
`/data` sin esperar la sesión — `src/features/config/pro.ts:76` y
`src/features/habits/useHabits.ts:36`. Con el backend al día no molestan en el
uso normal, pero dejan una carrera de ~1s en el arranque tras instalación limpia.
Se cierran con una línea (`enabled: authed`) en el próximo build.
