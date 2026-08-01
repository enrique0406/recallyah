# DEPLOY.md — Checklist de seguridad y despliegue de Recallyah

> Todo el endurecimiento ya está en el código, **apagado detrás de variables de
> entorno**. Desplegar = poner claves y prender flags. Seguí el orden.

---

## Runbook — despliegue en el VPS (Nginx + PM2 + certbot)

> Pasos exactos, en orden, para levantar el backend en `api.recallyah.com`.
> Archivos que ya vienen en el repo: `ecosystem.config.js` (PM2) y
> `deploy/nginx/api.recallyah.com.conf` (Nginx). El backend corre bajo el
> prefijo `/api` y escucha en `127.0.0.1:8787`.

**Requisitos en el servidor:** Node.js LTS (20+), MySQL 8.x, Nginx, PM2
(`npm i -g pm2`), y certbot (`sudo apt install certbot python3-certbot-nginx`).

**0. Rotar las claves comprometidas** → hacé la sección **§0** de abajo ANTES de
seguir (las 3 claves que estuvieron en `.env` se tratan como filtradas).

**1. Crear la base de datos (vacía) y su usuario:**
```sql
CREATE DATABASE recallyah_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'recallyah'@'localhost' IDENTIFIED BY 'UNA_PASSWORD_FUERTE';
GRANT ALL PRIVILEGES ON recallyah_prod.* TO 'recallyah'@'localhost';
FLUSH PRIVILEGES;
```

**2. Traer el código y configurar `backend/.env`** (nunca va a git):
```bash
git clone <repo> recallyah && cd recallyah
cp backend/.env.example backend/.env
nano backend/.env   # completar (ver §1 para la tabla de variables)
```
Mínimo obligatorio en producción:
```ini
NODE_ENV=production
DATABASE_URL="mysql://recallyah:UNA_PASSWORD_FUERTE@localhost:3306/recallyah_prod?connection_limit=10&pool_timeout=10&connect_timeout=10"
JWT_SECRET="<rotada — randomBytes(48)>"
CORS_ORIGIN="https://app.recallyah.com"   # origen(es) del frontend, coma-separado
APP_URL="https://app.recallyah.com"        # base de los enlaces de los correos
BREVO_API_KEY="<rotada>"
OPENAI_API_KEY="<rotada>"
PORT=8787
```

**3. Instalar dependencias y compilar** (el repo usa **npm**, hay `package-lock.json`):
```bash
cd backend
npm ci                 # `postinstall` corre `prisma generate`
npm run build          # genera dist/main.js
```

**4. Aplicar las migraciones sobre la DB vacía** (validado: las 13 corren limpias):
```bash
npm run prisma:deploy  # = prisma migrate deploy
```

**5. Arrancar con PM2** (auto-reinicio; nombre `recallyah-api`):
```bash
cd ..                        # a la raíz del repo (donde está ecosystem.config.js)
pm2 start ecosystem.config.js
pm2 save                     # persiste la lista de procesos
pm2 startup                  # (una vez) imprime un comando: ejecutalo para revivir en el boot
pm2 logs recallyah-api       # verificar que levantó sin errores
```

**6. Configurar Nginx** (proxy a `:8787`, con la carpeta del challenge de certbot):
```bash
sudo mkdir -p /var/www/certbot
sudo cp deploy/nginx/api.recallyah.com.conf /etc/nginx/sites-available/api.recallyah.com
sudo ln -s /etc/nginx/sites-available/api.recallyah.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

**7. Emitir el certificado TLS** (certbot agrega el server{} de 443 y redirige 80→443):
```bash
sudo certbot --nginx -d api.recallyah.com
```
> El record DNS `api.recallyah.com` → IP del VPS debe existir **antes** de correr certbot.

**8. Firewall — cerrar todo lo que no sea 80/443/22.** El backend escucha en
`127.0.0.1:8787` (loopback: en producción `NODE_ENV=production` lo bindea ahí solo),
así que Nginx llega y el mundo NO. Este paso es la segunda barrera: aunque un cambio
futuro reabra el 8787 a `0.0.0.0`, el firewall lo mantiene tapado. Sin él, el API
quedaría accesible directo en `http://<ip>:8787` — sin TLS, sin Nginx, sin el
rate-limit por IP real de Cloudflare.
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp        # SSH — NO te bloquees afuera
sudo ufw allow 80,443/tcp    # HTTP/HTTPS (Nginx)
sudo ufw enable
sudo ufw status verbose      # confirmá que 8787 y 3306 NO figuran
```
> `8787` (API) y `3306` (MySQL) nunca se abren: viven en loopback y solo se llegan
> desde el propio servidor. Si usás el Cloudflare Tunnel (ver §"Exponer el backend"),
> ni siquiera 80/443 hacen falta abiertos.

**9. Verificar de punta a punta:**
```bash
curl -s https://api.recallyah.com/api/health          # → {"status":"ok",...} (por Nginx)
curl -s --max-time 5 http://<IP-DEL-VPS>:8787/api/health  # DEBE fallar/timeout: 8787 no es público
```
Después seguí el resto del checklist de seguridad (§2–§4) y la verificación post-deploy.

---

## 0. Bloqueante de seguridad (ANTES de exponer nada)

- [ ] **Rotar las 3 claves vivas** que estuvieron en `backend/.env` (tratar como comprometidas):
  - `JWT_SECRET` → generar nueva: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
  - `OPENAI_API_KEY` → revocar la `sk-proj-…` vieja en el panel de OpenAI y crear otra.
  - `BREVO_API_KEY` → revocar la `xkeysib-…` vieja en Brevo y crear otra.
- [ ] Guardar las claves nuevas en el **gestor de secretos del hosting**, NO en un `.env` en el servidor ni en git.

> ⚠️ Rotar `JWT_SECRET` invalida todas las sesiones existentes (todos re-login). Es lo esperado.

---

## 1. Servidor / backend

- [ ] Desplegar el backend con **auto-reinicio**:
  - PM2: `pm2 start dist/main.js --name recallyah-api --max-restarts 10`
  - o Docker/compose con `restart: always`.
- [ ] Variables de entorno de producción (backend):

  | Variable | Valor | Por qué |
  |---|---|---|
  | `NODE_ENV` | `production` | Activa cookies `secure` + HSTS |
  | `JWT_SECRET` | (nueva, rotada) | — |
  | `DATABASE_URL` | `mysql://…?connection_limit=10&pool_timeout=10&connect_timeout=10` | Pool acotado: evita agotar MySQL |
  | `CORS_ORIGIN` | `https://recallyah.com,https://www.recallyah.com,https://<tu-dominio>.vercel.app` | Solo tus dominios (en prod NO se abre la LAN) — el dominio de Vercel es el del backoffice `recalia-admin` |
  | `APP_URL` | `https://recallyah.com` | Base de los enlaces de los correos |
  | `OPENAI_API_KEY` | (nueva, rotada) | — |
  | `AI_DAILY_LIMIT` | `100` | Cap diario de IA por usuario |
  | `AUTH_CACHE_TTL_MS` | `30000` | Cache de sesión (menos carga a la DB) |
  | `BREVO_API_KEY` | (nueva, rotada) | — |
| `ADMIN_READ_EMAILS` | tu email | Backoffice: quién puede buscar/ver usuarios (`GET /admin/users/*`) |
| `ADMIN_BILLING_EMAILS` | tu email | Backoffice: quién puede mutar (Pro, geckos, fase, monedas). Implica `ADMIN_READ_EMAILS` |

- [ ] `npm run prisma:deploy` (aplica migraciones) antes de arrancar.

### 1.1 Backups de MySQL — **hacelo ANTES de tener usuarios reales**

Perder la base es perder el producto. No hay vuelta atrás, y no hay usuario que
te perdone eso. El script está en `deploy/backup-mysql.sh`.

```bash
# Instalar (una vez, en el VPS)
sudo install -m 700 deploy/backup-mysql.sh /usr/local/bin/recallyah-backup
sudo mkdir -p /var/backups/recallyah && sudo chmod 700 /var/backups/recallyah

# Cron diario a las 3:17 AM (la hora "rara" es a propósito: en punto es cuando
# todo el mundo agenda sus cosas y el servidor se llena de picos)
sudo crontab -e
17 3 * * *  DB_PASS='…' /usr/local/bin/recallyah-backup >> /var/log/recallyah-backup.log 2>&1
```

Qué hace, y por qué cada cosa:

- `mysqldump --single-transaction`: volcado **consistente sin bloquear
  escrituras** (InnoDB). Sin eso, el backup nocturno traba la app.
- Comprime y **verifica** antes de darlo por bueno: tamaño mínimo creíble, gzip
  íntegro, y que el volcado **termine en `Dump completed`**. Este último es el que
  importa: un dump truncado (disco lleno, red cortada) **pasa el chequeo de gzip
  como si estuviera sano** — solo se lo caza por el cierre que falta. Verificado.
- Retención de 14 días, **rotando después de verificar** el nuevo: si el backup de
  hoy falla, no queremos haber borrado ya el de hace dos semanas.
- Falla ruidosamente (`set -e`). Un backup que falla en silencio es peor que no
  tener backup: te da confianza sin darte datos.

- [ ] Correrlo **a mano una vez** y **restaurarlo en una base de prueba**. Un
      backup no verificado no es un backup:
      ```bash
      gunzip -c /var/backups/recallyah/recallyah-AAAA-MM-DD.sql.gz | mysql -u… -p… restore_test
      ```

**Copia fuera del servidor — Backblaze B2.** Ya configurada. Es lo que convierte el
backup en un backup: una copia en el mismo disco que la base se va con la base.

- [ ] Instalar rclone en el VPS: `sudo -v ; curl https://rclone.org/install.sh | sudo bash`
- [ ] Las credenciales (`B2_BUCKET`, `B2_ENDPOINT`, `B2_KEY_ID`, `B2_APP_KEY`) van en
      `backend/.env`. El cron tiene que **cargarlas**:
      ```bash
      17 3 * * *  set -a; . /ruta/a/backend/.env; set +a; /usr/local/bin/recallyah-backup >> /var/log/recallyah-backup.log 2>&1
      ```
- [ ] La `applicationKey` de Backblaze debe estar **acotada a ese bucket** (App Keys →
      "Allow access to bucket: recallyah-backups"), no ser la clave maestra.

El script **falla (exit 1) si faltan las credenciales o si la copia no llega**: sube,
y después **verifica que el objeto exista en el bucket con el tamaño exacto**. Un
`rclone copy` puede salir con código 0 sin haber subido nada (por ejemplo con una key
de solo-listado), y ese es justo el fallo que no querés descubrir el día del desastre.
Rota a 14 días también en el bucket, para que la factura no crezca sola.

> Verificado de punta a punta: base → dump → Backblaze → **descarga** (checksum SHA-256
> idéntico) → **restauración en una base limpia** con los datos intactos.

### 1.2 Rotación de los logs de PM2

PM2 escribe a `./backend/logs/*.log` y **no los rota**: crecen hasta llenar el
disco del VPS — y con el disco lleno, MySQL deja de escribir.

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M        # rota al llegar a 10 MB
pm2 set pm2-logrotate:retain 14           # conserva 14 archivos
pm2 set pm2-logrotate:compress true       # los viejos, comprimidos
pm2 set pm2-logrotate:rotateInterval '0 0 * * *'   # y además, a diario
```

---

## 2. Cloudflare (frente al servidor)

- [ ] Crear el record **`api.recallyah.com`** con **nube naranja 🟠** (proxy activado).
- [ ] **Cerrar el origen** (crítico: si no, un atacante le pega directo a tu IP y se salta Cloudflare):
  - **Recomendado — Cloudflare Tunnel:** instalar `cloudflared` en el servidor y exponer el backend por el túnel. El servidor deja de tener puerto público. No hay que abrir puertos ni tocar firewall.
  - Alternativa: firewall que solo acepte los [rangos de IP de Cloudflare](https://www.cloudflare.com/ips/).
- [ ] **SSL/TLS → modo "Full (strict)"** (cifra también el tramo Cloudflare→origen).
- [ ] **"Always Use HTTPS"** activado.
- [ ] **Bot Fight Mode** activado (Security → Bots).
- [ ] Una **regla de Rate Limiting** para `/api/*` (ej. 100 req / 10s por IP).

---

## 3. Prender los flags (con Cloudflare ya delante)

- [ ] Backend: `TRUST_CF_HEADER=true` → el rate limit leerá la IP real de `CF-Connecting-IP`.
- [ ] **Cloudflare Turnstile** (anti-bot en registro / olvido de contraseña / waitlist):
  1. Panel de Cloudflare → Turnstile → crear un widget para `recallyah.com`.
  2. Backend: `TURNSTILE_ENABLED=true` + `TURNSTILE_SECRET="<Secret Key>"`.
  3. Frontend (build): `VITE_TURNSTILE_SITE_KEY="<Site Key>"`.
  4. Rebuild del frontend (`npm run build`) para que la site key entre al bundle.

> Sin `VITE_TURNSTILE_SITE_KEY`, el frontend no muestra el widget; sin
> `TURNSTILE_ENABLED=true`, el backend no lo exige. Ambos deben coincidir.

---

## 4. Verificación post-deploy

- [ ] Login/registro/reset funcionan de punta a punta.
- [ ] Con Turnstile activo: el registro/waitlist exige el widget; sin resolverlo, 403.
- [ ] "Cerrar todas las sesiones" bota los otros dispositivos (tras ≤30s por el cache).
- [ ] Un body enorme (>100 KB) devuelve 413.
- [ ] Rate limit: muchas peticiones seguidas devuelven 429.
- [ ] Backups: confirmar que corrió al menos un snapshot **y que restaura** (ver 1.1).
- [ ] `GET /api/health` devuelve `{"status":"ok","db":"ok"}` — y **503 si MySQL se cae**
      (ahora el healthcheck toca la base; apagá MySQL un segundo y comprobalo).

---

## Resumen del endurecimiento ya en el código

| Defensa | Flag / var | Estado por defecto |
|---|---|---|
| Aislamiento por usuario (anti-IDOR) | — | Siempre activo |
| Sin SQL injection (Prisma, cero SQL crudo) | — | Siempre activo |
| Body limit 100 KB | — | Siempre activo |
| Rate limit (global + auth + IA) | — | Siempre activo |
| Cap diario de IA por usuario | `AI_DAILY_LIMIT` | 100 |
| Cache de sesión (menos carga DB) | `AUTH_CACHE_TTL_MS` | 30s |
| CORS estricto en prod | `NODE_ENV=production` | LAN abierta solo en dev |
| HSTS + cookies secure | `NODE_ENV=production` | — |
| IP real de Cloudflare en rate limit | `TRUST_CF_HEADER` | apagado |
| Turnstile anti-bot | `TURNSTILE_ENABLED` + keys | apagado |
| Shutdown limpio del pool de Prisma | — | Siempre activo |
