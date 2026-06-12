# Deploy del landing + waitlist (Brevo) en Vercel

El landing vive dentro de este SPA (`frontend/`) y se muestra en `/` para visitantes.
El waitlist funciona con **funciones serverless de Vercel** (`api/whitelist`) que usan
**Brevo** para guardar el contacto y enviar el correo de bienvenida — **no necesita el
backend NestJS ni MySQL**.

## Configuración del proyecto en Vercel

- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

`vercel.json` ya enruta el SPA (todo a `index.html`) **excepto** `/api/*` (las funciones).

## Variables de entorno (Settings → Environment Variables)

| Variable | Obligatoria | Para qué |
|---|---|---|
| `VITE_API_URL` | **sí** | Poné `/api` (que el formulario pegue a las funciones del mismo dominio). |
| `BREVO_API_KEY` | **sí** | API key de Brevo (con permisos de Transactional + Contacts). |
| `BREVO_SENDER_EMAIL` | recomendada | Remitente **verificado** en Brevo (ej. `noreply@tudominio.com`). |
| `BREVO_SENDER_NAME` | no | Nombre del remitente (default `Recallyah`). |
| `BREVO_LIST_ID` | no | Id de una lista de contactos de Brevo donde guardar los correos (y contar). |

> `VITE_API_URL` es de **build** (Vite la inyecta), así que tiene que estar puesta antes
> del deploy. Las `BREVO_*` las leen las funciones en runtime.

## Endpoints (funciones serverless)

- `POST /api/whitelist` `{ email }` → guarda el contacto (si hay `BREVO_LIST_ID`) y envía el correo.
- `GET /api/whitelist/count` → `{ count }` (total de la lista de Brevo).

## Pasos

1. En Brevo: creá una **lista de contactos** (anotá su id para `BREVO_LIST_ID`) y verificá
   el remitente (`BREVO_SENDER_EMAIL`).
2. En Vercel: New Project → importá el repo → Root Directory `frontend` → poné las variables → Deploy.
3. Probá el formulario del landing: deberías recibir el correo de bienvenida.
