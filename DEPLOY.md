# DEPLOY.md — Checklist de seguridad y despliegue de Recallyah

> Todo el endurecimiento ya está en el código, **apagado detrás de variables de
> entorno**. Desplegar = poner claves y prender flags. Seguí el orden.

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
  | `CORS_ORIGIN` | `https://recallyah.com,https://www.recallyah.com` | Solo tus dominios (en prod NO se abre la LAN) |
  | `APP_URL` | `https://recallyah.com` | Base de los enlaces de los correos |
  | `OPENAI_API_KEY` | (nueva, rotada) | — |
  | `AI_DAILY_LIMIT` | `100` | Cap diario de IA por usuario |
  | `AUTH_CACHE_TTL_MS` | `30000` | Cache de sesión (menos carga a la DB) |
  | `BREVO_API_KEY` | (nueva, rotada) | — |

- [ ] `npm run prisma:deploy` (aplica migraciones) antes de arrancar.
- [ ] **Backups automáticos de MySQL** activados en el hosting/DB (sin esto, un borrado o fallo = datos perdidos).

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
- [ ] Backups: confirmar que corrió al menos un snapshot.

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
