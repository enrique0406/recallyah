# Desplegar el backend de Recallyah en el VPS

> Para alguien que no tocó este proyecto antes. Seguí el orden: cada paso asume
> el anterior. Si algo no coincide con lo que ves, **pará y preguntá** — no
> improvises con la base de datos.
>
> Consolida `DEPLOY.md` (runbook original) + el checklist de deploy que estaba
> suelto en `recallyah-pendientes-futuros.md` (repo `recallyah-mono`).

## Qué es esto

Backend **NestJS + Prisma + MySQL**. Corre bajo el prefijo `/api`, escucha en
`127.0.0.1:8787` (loopback: no se expone directo a internet), con **Nginx**
delante haciendo TLS y **PM2** manteniéndolo vivo.

- **Repo:** `recallyah` (este). El móvil vive en `recallyah-mono` — no confundir.
- **Dominio del API:** `api.recallyah.com` → la app móvil le pega a
  `https://api.recallyah.com/api`.
- **Archivos que ya vienen en el repo:** `ecosystem.config.js` (PM2),
  `deploy/nginx/api.recallyah.com.conf` (Nginx), `deploy/backup-mysql.sh` (backup).

**Requisitos en el servidor:** Node.js LTS (20+), MySQL 8.x, Nginx, PM2
(`npm i -g pm2`), certbot (`sudo apt install certbot python3-certbot-nginx`),
rclone (se instala en §6).

---

## ⛔ PASO 0 — Antes de empezar: confirmá que el código está en el remoto

**Esto es un bloqueante real, no una formalidad.** Al momento de escribir esto,
el trabajo de producción (Sentry, backups a Backblaze, facturación, hardening)
existe **solo en la máquina de David, sin pushear**. Un `git clone` te trae un
backend **sin** `deploy/backup-mysql.sh` y **sin** `backend/src/instrument.ts`
(Sentry) — y la mitad de este documento no va a tener sentido.

Antes de tocar el VPS, verificá que la rama que vas a desplegar tiene esto:

```bash
git clone <repo> recallyah && cd recallyah
git checkout <RAMA_DE_DEPLOY>     # confirmar con David cuál es

# Los tres tienen que existir. Si falta alguno, PARÁ y avisá a David:
ls deploy/backup-mysql.sh backend/src/instrument.ts ecosystem.config.js
```

> **David:** hasta que pushees (y decidas si va por `main` o por la rama), José
> no puede hacer nada de acá. Es el primer dominó.

---

## 1. Base de datos (vacía) y su usuario

```sql
CREATE DATABASE recallyah_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'recallyah'@'localhost' IDENTIFIED BY 'UNA_PASSWORD_FUERTE';
GRANT ALL PRIVILEGES ON recallyah_prod.* TO 'recallyah'@'localhost';
FLUSH PRIVILEGES;
```

MySQL escucha solo en loopback: el `3306` **nunca** se abre al mundo (§8).

---

## 2. El `.env` de producción

```bash
cp backend/.env.example backend/.env
nano backend/.env
```

`backend/.env` **nunca va a git**. `backend/.env.example` documenta cada variable
con su porqué — vale la pena leerlo. Acá va lo que **cambia en producción**:

### 2.1 Núcleo (sin esto no arranca)

```ini
NODE_ENV=production
DATABASE_URL="mysql://recallyah:UNA_PASSWORD_FUERTE@localhost:3306/recallyah_prod?connection_limit=10&pool_timeout=10&connect_timeout=10"
JWT_SECRET="<generar, ver abajo>"
PORT=8787
```

- **`connection_limit=10&pool_timeout=10&connect_timeout=10` no es opcional.** Sin
  pool acotado, una query lenta agota las conexiones de MySQL y tumba el servicio
  sin que nadie ataque.
- **`JWT_SECRET`** debe tener 32+ caracteres. El backend **no arranca** si es más
  corto o si queda el placeholder (lo valida `validateConfig` en `main.ts`):
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```
- **`NODE_ENV=production`** activa cookies `secure`, HSTS, CORS estricto, y bindea
  el proceso a `127.0.0.1`.

### 2.2 URLs y CORS

```ini
CORS_ORIGIN="https://recallyah.com,https://www.recallyah.com"
APP_URL="https://recallyah.com"
```

- `CORS_ORIGIN`: orígenes exactos del **frontend web**, coma-separados. En
  producción **no** se abre la LAN (eso es solo dev).
- `APP_URL`: base de los enlaces de los correos (reset de contraseña,
  verificación). Si está mal, los correos mandan a la gente a ninguna parte.
- **La app móvil no necesita nada de esto**: usa Bearer token, no cookies, y no
  manda `Origin`. Le pega a `https://api.recallyah.com/api`, que es un valor que
  ya está horneado en el build del móvil — no se configura acá.

### 2.3 Claves rotadas (tratar las viejas como filtradas)

Estas tres estuvieron en un `.env` que se considera comprometido. **Revocá las
viejas y creá nuevas**, no las reutilices:

```ini
OPENAI_API_KEY="<nueva — revocar la sk-proj-… vieja en el panel de OpenAI>"
BREVO_API_KEY="<nueva — revocar la xkeysib-… vieja en Brevo>"
BREVO_SENDER_EMAIL="noreply@recallyah.com"
BREVO_SENDER_NAME="Recallyah"
```

> Rotar `JWT_SECRET` invalida todas las sesiones (todos re-login). Es lo esperado.

### 2.4 Flags de producción — los que fallan en silencio si se olvidan

```ini
TRUST_CF_HEADER="true"
ALLOW_SELF_SERVE_PRO=""
AI_DAILY_LIMIT=100
AUTH_CACHE_TTL_MS=30000
```

- **`TRUST_CF_HEADER="true"`** — solo si el API queda **detrás de Cloudflare**
  (§9). Si se olvida, el rate limiter ve la IP del proxy y **todo el tráfico
  mundial cuenta como una sola IP**: fallo silencioso y catastrófico. Al revés
  también importa: con el API expuesto directo (sin Cloudflare) esto tiene que
  quedar en `false`, porque cualquiera podría falsear el header y su IP.
  El backend **avisa en los logs al arrancar** si está en producción y esto no
  está en `true`.
- **`ALLOW_SELF_SERVE_PRO=""` (vacío)** — habilita `POST /auth/pro`, que activa
  Pro **sin cobrar**. Es una herramienta de desarrollo. En producción, con las
  compras vivas, dejarla prendida significa que **nadie paga nunca**. Apagada =
  cualquier valor que no sea `"true"`; vacío es lo correcto.
  Para regalar Pro de verdad (cuentas de prueba, la del revisor de la tienda):
  ```bash
  cd backend && npx ts-node scripts/grant-pro.ts <email>
  ```

### 2.5 Sentry (errores)

```ini
SENTRY_DSN="<Sentry → Settings → Client Keys>"
SENTRY_TRACES_SAMPLE_RATE=0
SENTRY_RELEASE=""   # se setea en el deploy, ver abajo
```

- **`SENTRY_DSN` vacío = Sentry inerte** (no envía, no rompe). Si lo dejás vacío
  en el VPS, estás volando a ciegas sin darte cuenta.
- Se reportan los **5xx** (con request-id, ruta y userId) y los crashes. Los 4xx
  no: son el usuario equivocándose, no la app rompiéndose.
- Nunca se mandan cookies ni headers (`sendDefaultPii: false`): ahí viaja el JWT.
- **`SENTRY_RELEASE`** — sin esto Sentry no puede decirte **qué deploy rompió
  qué**. En cada deploy, en el VPS:
  ```bash
  SENTRY_RELEASE=$(git rev-parse --short HEAD)   # y ponelo en el .env
  ```
- `SENTRY_TRACES_SAMPLE_RATE=0` = solo errores (el APM cuesta cuota). Subilo a
  `0.1` si algún día querés percentiles de latencia.

### 2.6 Backblaze B2 (backup fuera del servidor)

```ini
B2_BUCKET="recallyah-backups"
B2_ENDPOINT="https://s3.us-east-005.backblazeb2.com"
B2_KEY_ID="<llave NUEVA, ver §6.3>"
B2_APP_KEY="<llave NUEVA, ver §6.3>"
```

### 2.7 Push nativo — qué NO va acá

**No hay variables de FCM en este `.env`.** Es la confusión fácil, así que queda
explícito:

- El backend manda push por el **Expo Push Service**
  (`expo-push.service.ts`), no habla con FCM directamente.
- Las credenciales de **FCM viven en EAS** (proyecto de Expo), del lado del
  **móvil** — se suben con `eas credentials`. No tocan el VPS.
- Lo único relacionado acá es **`EXPO_ACCESS_TOKEN`**, y es **opcional**: solo
  hace falta si en el panel de Expo se activa "Enhanced Security for Push
  Notifications". Si no lo activaste, dejalo vacío y el push funciona igual.

```ini
EXPO_ACCESS_TOKEN=""   # opcional, ver arriba
```

### 2.8 Turnstile (anti-bot) — se prende en §9

```ini
TURNSTILE_ENABLED="false"   # pasa a "true" recién con Cloudflare delante
TURNSTILE_SECRET=""
```

---

## 3. Instalar, compilar y migrar

El backend usa **npm** (hay `package-lock.json`), no pnpm:

```bash
cd backend
npm ci            # el postinstall corre `prisma generate`
npm run build     # genera dist/main.js
```

**Migraciones de Prisma — son 19 y hay que correrlas a mano:**

```bash
npm run prisma:deploy    # = prisma migrate deploy
```

> ⚠️ **Las migraciones NO son automáticas al arrancar PM2.** Si desplegás código
> nuevo y te olvidás de esto, el backend arranca contra un esquema viejo y falla
> en runtime. En **cada** deploy futuro: `npm run prisma:deploy` **antes** de
> `pm2 reload`.
>
> `migrate deploy` solo aplica migraciones pendientes; nunca borra datos ni pide
> confirmación. Es el comando correcto para producción (`migrate dev` **no** lo es).

---

## 4. Arrancar con PM2

```bash
cd ..                        # raíz del repo (donde está ecosystem.config.js)
pm2 start ecosystem.config.js
pm2 save                     # persiste la lista de procesos
pm2 startup                  # (una vez) imprime un comando: ejecutalo para revivir en el boot
pm2 logs recallyah-api       # verificar que levantó sin errores
```

---

## 5. Rotación de logs de PM2

PM2 escribe a `./backend/logs/*.log` y **no los rota**: crecen hasta llenar el
disco — y con el disco lleno, **MySQL deja de escribir**.

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 14
pm2 set pm2-logrotate:compress true
pm2 set pm2-logrotate:rotateInterval '0 0 * * *'
```

---

## 6. Backups — hacelo ANTES de tener usuarios reales

Perder la base es perder el producto. El script es `deploy/backup-mysql.sh`:
hace el dump, lo **verifica**, lo sube a Backblaze, **verifica que llegó**, y rota
a 14 días. Falla ruidosamente (`set -e`) — un backup que falla en silencio es peor
que no tener backup, porque te da confianza sin darte datos.

### 6.1 rclone (obligatorio)

El script usa rclone para subir a Backblaze. **Sin él, el dump se hace pero nunca
sale del servidor** — o sea, no te salva del único caso donde de verdad lo
necesitás: que se muera el VPS.

```bash
sudo -v ; curl https://rclone.org/install.sh | sudo bash
rclone version    # confirmar
```

> No hace falta `rclone config`: el script se configura por variables de entorno
> (habla B2 por su API compatible con S3).

### 6.2 Instalar el script

```bash
sudo install -m 700 deploy/backup-mysql.sh /usr/local/bin/recallyah-backup
sudo mkdir -p /var/backups/recallyah && sudo chmod 700 /var/backups/recallyah
```

### 6.3 Rotar la llave de Backblaze (hacelo hoy, no después)

La llave actual se usó en desarrollo. Creá una **Application Key limpia**:

1. Backblaze → **App Keys** → *Add a New Application Key*.
2. **Acotada a ese bucket**: "Allow access to bucket: `recallyah-backups`".
   Nunca la llave maestra.
3. Poné `B2_KEY_ID` y `B2_APP_KEY` en `backend/.env` (§2.6).
4. Borrá la llave vieja.

### 6.4 El cron (ojo con el entorno)

**Cron corre con un entorno pelado: no hereda las variables de tu shell.** Si no
le cargás el `.env`, el script arranca sin credenciales de Backblaze y falla —
todas las noches, sin que nadie mire.

```bash
sudo crontab -e
```

```cron
17 3 * * * set -a; . /ruta/absoluta/a/recallyah/backend/.env; set +a; /usr/local/bin/recallyah-backup >> /var/log/recallyah-backup.log 2>&1
```

Las 3:17 AM: la hora "rara" es a propósito — en punto es cuando todo el mundo
agenda sus cron y el servidor se llena de picos.

**El script no lee `DATABASE_URL`.** Usa variables sueltas, y por eso el `.env`
tiene que tener este bloque (está en `.env.example`), o el backup se cae todas las
noches sin que nadie mire:

```ini
DB_NAME="recallyah_prod"    # ← OJO: el default del script es "recallyah", no el de prod
DB_USER="recallyah"
DB_PASS="UNA_PASSWORD_FUERTE"
```

`DB_PASS` va en el `.env` (modo 600), **no** en la línea del cron: ahí quedaría
visible para cualquiera que corra `ps`.

### 6.5 Probar el backup a mano — y **restaurarlo**

Un backup no verificado no es un backup:

```bash
set -a; . /ruta/a/recallyah/backend/.env; set +a
/usr/local/bin/recallyah-backup           # debe terminar en 0 y decir que subió

# Restaurar en una base de prueba (NO en la de producción):
mysql -e "CREATE DATABASE restore_test"
gunzip -c /var/backups/recallyah/recallyah_prod-AAAA-MM-DD.sql.gz | mysql restore_test
mysql -e "SELECT COUNT(*) FROM restore_test.User"
mysql -e "DROP DATABASE restore_test"
```

---

## 7. Nginx + TLS

```bash
sudo mkdir -p /var/www/certbot
sudo cp deploy/nginx/api.recallyah.com.conf /etc/nginx/sites-available/api.recallyah.com
sudo ln -s /etc/nginx/sites-available/api.recallyah.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

sudo certbot --nginx -d api.recallyah.com
```

> El record DNS `api.recallyah.com` → IP del VPS debe existir **antes** de correr
> certbot, o el challenge falla.

---

## 8. Firewall (ufw)

El backend ya escucha en `127.0.0.1:8787`, así que Nginx llega y el mundo no.
Esto es la **segunda barrera**: si un cambio futuro reabre el 8787 a `0.0.0.0`,
el firewall lo mantiene tapado.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp        # SSH — NO te bloquees afuera
sudo ufw allow 80,443/tcp    # HTTP/HTTPS (Nginx)
sudo ufw enable
sudo ufw status verbose      # confirmá que 8787 y 3306 NO figuran
```

---

## 9. Cloudflare y los flags que dependen de él

- [ ] Record `api.recallyah.com` con **nube naranja 🟠** (proxy activado).
- [ ] **Cerrar el origen** — crítico: si no, un atacante le pega directo a tu IP y
      se salta Cloudflare entero.
  - **Recomendado — Cloudflare Tunnel:** `cloudflared` en el servidor; deja de
    haber puerto público (ni 80/443 hacen falta abiertos).
  - Alternativa: firewall que solo acepte los [rangos de Cloudflare](https://www.cloudflare.com/ips/).
- [ ] **SSL/TLS → "Full (strict)"**.
- [ ] **"Always Use HTTPS"** activado.
- [ ] **Bot Fight Mode** (Security → Bots).
- [ ] Rate Limiting para `/api/*` (ej. 100 req / 10s por IP).

**Recién con Cloudflare delante**, prendé en `backend/.env`:

```ini
TRUST_CF_HEADER="true"
TURNSTILE_ENABLED="true"
TURNSTILE_SECRET="<Secret Key del widget de Turnstile>"
```

Y en el **frontend** (build): `VITE_TURNSTILE_SITE_KEY="<Site Key>"` + rebuild,
para que la site key entre al bundle. Sin la site key el frontend no muestra el
widget; sin `TURNSTILE_ENABLED=true` el backend no lo exige. **Los dos o ninguno.**

Después de cambiar el `.env`: `pm2 reload recallyah-api`.

---

## 10. Verificación post-deploy

### 10.1 Health con DB (200, y 503 si MySQL cae)

El health check **toca la base**: una app que no puede leer su base está caída,
aunque el proceso Node viva.

```bash
curl -s https://api.recallyah.com/api/health
# → {"status":"ok","db":"ok","ts":"..."}
```

Probá también el fallo — es la mitad que nadie verifica:

```bash
sudo systemctl stop mysql
curl -s -o /dev/null -w '%{http_code}\n' https://api.recallyah.com/api/health   # → 503
sudo systemctl start mysql
curl -s https://api.recallyah.com/api/health                                    # → 200 de nuevo
```

Y que el `8787` **no** sea público:

```bash
curl -s --max-time 5 http://<IP-DEL-VPS>:8787/api/health   # DEBE fallar / timeout
```

### 10.2 El dump llegó a Backblaze

No alcanza con que el script diga que subió: mirá el bucket.

```bash
set -a; . /ruta/a/recallyah/backend/.env; set +a
export RCLONE_CONFIG_B2_TYPE=s3 RCLONE_CONFIG_B2_PROVIDER=Other
export RCLONE_CONFIG_B2_ENDPOINT="$B2_ENDPOINT"
export RCLONE_CONFIG_B2_ACCESS_KEY_ID="$B2_KEY_ID"
export RCLONE_CONFIG_B2_SECRET_ACCESS_KEY="$B2_APP_KEY"
rclone ls "B2:${B2_BUCKET}/mysql"    # tiene que listar el .sql.gz de hoy, con tamaño > 10 KB
```

Al día siguiente, confirmá que el **cron** corrió solo:

```bash
tail -20 /var/log/recallyah-backup.log
```

### 10.3 Sentry recibe un error de prueba

Que el DSN esté en el `.env` no prueba que los errores lleguen. Mandá uno:

```bash
cd /ruta/a/recallyah/backend
node -e "
require('dotenv/config');
const S = require('@sentry/nestjs');
S.init({ dsn: process.env.SENTRY_DSN, release: process.env.SENTRY_RELEASE, environment: 'production' });
S.captureException(new Error('prueba de deploy — se puede borrar'));
S.close(2000).then(() => console.log('enviado'));
"
```

Andá al panel de Sentry: el error debe aparecer en **segundos**, con
`environment: production` y el `release` del commit. Si no llega, agregá
`SENTRY_DEBUG=1` al `.env` y mirá los logs — es la única forma de distinguir "no
hubo errores" de "los errores no están llegando", que desde afuera se ven igual.

Después borrá el error de prueba del panel.

### 10.4 El resto

- [ ] Login / registro / reset de contraseña, de punta a punta.
- [ ] Con Turnstile activo: el registro exige el widget; sin resolverlo, 403.
- [ ] "Cerrar todas las sesiones" bota los otros dispositivos (tarda ≤30s por el
      cache de `AUTH_CACHE_TTL_MS`).
- [ ] Un body >100 KB devuelve 413.
- [ ] Muchas peticiones seguidas devuelven 429.
- [ ] **`POST /api/auth/pro` devuelve 403** (confirma que `ALLOW_SELF_SERVE_PRO`
      está apagado y nadie se regala Pro).

---

## Deploys posteriores (la versión corta)

```bash
cd /ruta/a/recallyah
git pull
cd backend
npm ci
npm run prisma:deploy                      # NO te lo saltees
npm run build
# actualizar SENTRY_RELEASE en el .env:
sed -i "s/^SENTRY_RELEASE=.*/SENTRY_RELEASE=\"$(git rev-parse --short HEAD)\"/" .env
cd .. && pm2 reload recallyah-api
curl -s https://api.recallyah.com/api/health
```

---

## Referencia rápida — variables de producción

| Variable | Valor en prod | Si te la olvidás |
|---|---|---|
| `NODE_ENV` | `production` | Sin cookies secure / HSTS; CORS abierto a la LAN |
| `DATABASE_URL` | `…?connection_limit=10&pool_timeout=10&connect_timeout=10` | Una query lenta agota MySQL |
| `JWT_SECRET` | 32+ chars, rotado | **No arranca** |
| `CORS_ORIGIN` | `https://recallyah.com,https://www.recallyah.com` | El frontend no puede llamar al API |
| `APP_URL` | `https://recallyah.com` | Los enlaces de los correos van a ninguna parte |
| `TRUST_CF_HEADER` | `true` (con Cloudflare) | **El rate limit ve una sola IP mundial** |
| `ALLOW_SELF_SERVE_PRO` | `""` (vacío) | **Cualquiera se regala Pro; nadie paga** |
| `SENTRY_DSN` | el DSN real | Volás a ciegas sin saberlo |
| `SENTRY_RELEASE` | `$(git rev-parse --short HEAD)` | Sentry no sabe qué deploy rompió qué |
| `B2_*` | bucket + llave **nueva** acotada | El backup no sale del VPS |
| `OPENAI_API_KEY` | rotada | — |
| `BREVO_API_KEY` | rotada | — |
| `EXPO_ACCESS_TOKEN` | vacío (salvo Enhanced Security) | — |
| `TURNSTILE_ENABLED` / `TURNSTILE_SECRET` | `true` + secret (con Cloudflare) | Bots crean cuentas en masa |
| `AI_DAILY_LIMIT` | `100` | — |
| `AUTH_CACHE_TTL_MS` | `30000` | — |
</content>
</invoke>
