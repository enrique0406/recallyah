# Recallyah

Rutinas, hábitos y notas en un solo sistema. Captura rápido (incluso por voz con IA),
organiza tu semana en el calendario y hacé crecer una **mascota de racha** (un gecko
que nace y evoluciona) con **todo lo que completás** —rutinas y hábitos por igual—,
mientras mirás tu progreso real.

Monorepo:

- **`frontend/`** — React 19 + Vite + TypeScript, Zustand, framer-motion, PWA instalable.
- **`backend/`** — NestJS 11 (arquitectura hexagonal) + Prisma + MySQL, auth nativo (cookie
  httpOnly), IA vía OpenAI.

> La app **requiere internet**: el backend es la única fuente de verdad (no hay modo offline de datos).

## Desarrollo

Requisitos: Node 20+, MySQL (o `docker compose` para levantarlo).

```bash
# 1) Backend
cd backend
cp .env.example .env          # completá DATABASE_URL, JWT_SECRET, etc. (ver abajo)
npm install                   # corre `prisma generate` (postinstall)
npm run db:up                 # opcional: MySQL en Docker
npm run prisma:migrate        # aplica migraciones (dev)
npm run start:dev             # API en http://0.0.0.0:8787/api

# 2) Frontend (otra terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Desde otro dispositivo de la **misma red** (celular), entrá a `http://<IP-del-equipo>:5173`.
El frontend detecta el host y apunta el API a `http://<IP>:8787/api` automáticamente
(el backend escucha en `0.0.0.0` y su CORS acepta la LAN privada). Si no carga, abrí los
puertos 5173 y 8787 en el firewall.

### Variables de entorno

**Backend** (`backend/.env`): `DATABASE_URL`, `JWT_SECRET` (largo y aleatorio),
`JWT_EXPIRES_IN`, `PORT` (8787), `CORS_ORIGIN`, `GOOGLE_CLIENT_ID`, `OPENAI_API_KEY`,
`OPENAI_MODEL`, `NODE_ENV` (`production` activa cookies `secure`).

**Frontend** (`frontend/.env`): `VITE_GOOGLE_CLIENT_ID`, y opcional `VITE_API_URL`
(fuerza la base del API; si no, se deriva del host).

## Build / Producción

```bash
# Backend
cd backend && npm run deploy:prod   # prisma migrate deploy + nest build + node dist/main.js
# Frontend
cd frontend && npm run build        # genera dist/ (SPA estática + service worker PWA)
```

Serví `frontend/dist/` como estático (nginx/host) y proxeá `/api` al backend, **o** serví
front y back bajo el mismo dominio. Health check del backend: `GET /api/health`.

## Seguridad (resumen)

- Auth nativo con bcrypt + JWT en cookie `httpOnly`/`sameSite`; Google Sign-In verificado en server.
- Aislamiento por usuario en todas las consultas; guards JWT en todos los controllers.
- Rate limiting (`@nestjs/throttler`): general 200/60s, auth 10/60s, IA 20/60s.
- `helmet`, `ValidationPipe` con whitelist + límites de tamaño, filtro global de excepciones,
  CORS restringido a los orígenes configurados + LAN privada.

## Estado y pendientes

Ver **[`PRODUCCION.md`](./PRODUCCION.md)** para la auditoría completa y lo que falta antes de
producción (entre lo pendiente: cola/reintento de mutaciones offline, tests + CI, logging/monitoreo,
unificar el etiquetado de IA/notas con el sistema de tags nuevo).
