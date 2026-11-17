# Para José — Recallyah Board + Admin (producción)

Cubre el backend, Recallyah Board (panel del gimnasio) y Recallyah Admin (backoffice).
Oscar no puede deployar el servidor: esto se hace en el VPS y en Vercel.

## Copiá y pegá

```
Rama: mejoras-fase-1-3   (avance directo, sin rebase)
Migraciones nuevas:
  20261111075802_routine_wizard
  20261115230000_routine_step_media
  20261116170000_item_gym_assignment

Variables nuevas / a revisar en backend/.env:
  PUBLIC_API_URL            URL pública del API, sin /api al final (ej. https://api.recallyah.com)
  CORS_ORIGIN               debe incluir Board y Admin: https://board.recallyah.com,https://recallyah-admin.vercel.app (y el dominio propio de Admin si lo tiene)
  REVENUECAT_WEBHOOK_AUTH_HEADER   (pendiente de antes; mismo valor que en RevenueCat → Webhooks)
  BREVO_*                   para los correos (avisos de login de admin, recuperar contraseña)
  ADMIN_BILLING_EMAILS      los 3 correos con acceso total a Recallyah Admin (separados por coma; pedírselos a Oscar)
  ADMIN_READ_EMAILS=""      vacío: nadie más entra
  ADMIN_REGION_CR_EMAILS, ADMIN_REGION_MX_EMAILS   vacías: nadie más entra
  GYM_DUES_ENABLED          NO ponerla (mensualidad del gym desactivada a propósito)

Cuentas de Admin (una sola vez, después de poner ADMIN_BILLING_EMAILS):
  ADMIN_INITIAL_PASSWORD='<la que diga Oscar>' node scripts/set-admin-accounts.js
  Crea las 3 cuentas (o les pone esa contraseña si ya existen). No guardar la contraseña en el repo.
```

## 1. Traer el código

La rama local está **por delante** del remoto (10 commits) y no divergida: el push es un avance
directo (fast-forward), no hace falta rebase.

```bash
cd ~/recallyah
git rev-parse --short HEAD          # anotá este hash por si hay que volver
git fetch origin && git checkout mejoras-fase-1-3 && git pull --ff-only origin mejoras-fase-1-3
```

Si `--ff-only` falla: pará y avisá. No fuerces merge.

## 2. Backend

```bash
cd backend
npm ci
npx prisma migrate deploy      # aplica routine_wizard, routine_step_media e item_gym_assignment
npm run build
pm2 restart <nombre-del-proceso>   # o el equivalente que usen
```

Las tres migraciones **solo agregan columnas** (nulas) y un índice: no tocan datos existentes y se
pueden aplicar con la app andando.

## 3. Fotos de ejercicios

La biblioteca base trae 114 ejercicios con foto. Las imágenes están en
`backend/assets/exercises/` (7 MB, ya van en el repo) y el servidor las sirve en
`/media/exercises/…`. Para que los links salgan bien hay que tener **`PUBLIC_API_URL`**
puesto. Prueba: abrir `https://<api>/media/exercises/Cable_Hip_Adduction.jpg`.

## 4. Variables y paneles en Vercel

| Proyecto | Variable | Valor |
|---|---|---|
| Recallyah Board | `VITE_API_URL` | `https://<api>/api` |
| Recallyah Board | `VITE_QR_BASE_URL` | `https://recallyah.com/gym` |
| Recallyah Admin | `VITE_API_URL` | `https://<api>/api` |
| Recallyah Admin | `VITE_BOARD_URL` | URL pública de Board |
| Recallyah Admin | `VITE_QR_BASE_URL` | `https://recallyah.com/gym` |

- **Recallyah Board** ya está desplegado en Vercel (proyecto `recallyah-board`, repo `recallyah-gym`) con el dominio **https://board.recallyah.com**. Variables ya puestas: `VITE_API_URL=https://api.recallyah.com/api` y `VITE_QR_BASE_URL=https://recallyah.com/gym`. La landing ya apunta a ese dominio, no hace falta `VITE_BOARD_URL`.
- **No** definir `VITE_DEV_LOGIN_EMAIL` / `VITE_DEV_LOGIN_PASSWORD` en producción
  (son solo para desarrollo; hoy están en `recalia-admin/.env.local`, que no se sube).
- Cookies: el panel usa token en cabecera (`X-Auth-Mode: token`), no cookie de sesión.
  Con `CORS_ORIGIN` correcto no necesita nada más.

## Orden importante

Este backend va **antes** que la app 1.2.0 de las tiendas: la app nueva espera los campos
`fromGym`, `mediaUrl` y `youtubeUrl`. Las apps viejas siguen funcionando con este backend.

## 5. Probar en producción (10 minutos)

1. En **Admin → Gimnasios → Nuevo gimnasio**: crear uno de prueba. Debe mostrar correo + contraseña temporal.
2. Entrar a **Board** con esos datos → pide elegir contraseña propia → entra.
3. En Board: **Rutinas → Nueva rutina → Agregar ejercicio → Biblioteca Recallyah**: salen ejercicios **con foto**.
4. Agregar un cliente → **Medidas → Nueva medición**: calendario y "Próxima medición" funcionan.
5. Entrar a Admin con uno de los 3 correos: entra. Con cualquier otra cuenta: no entra.
6. En Admin, en la ficha del gimnasio: **Generar nueva contraseña** muestra una contraseña nueva.
7. Borrar el gimnasio de prueba.

## 6. Si algo sale mal

- Volver al hash anotado en el paso 1: `git checkout <hash>` + `npm run build` + reiniciar.
- Las migraciones nuevas solo agregan columnas: no hace falta revertirlas.

## Lo que NO está en este pull

- La app móvil 1.2.0 (modales de imagen/video, rutinas del gym bloqueadas): vive en `recallyah-mono`,
  rama `scaffold/monorepo-mobile`, y va por las tiendas, no por este deploy. El backend
  ya manda `mediaUrl` y `youtubeUrl` en cada paso, así que es compatible hacia atrás
  (las apps viejas ignoran esos campos).
- La web pública (`recallyah.com`): sigue pendiente la política de privacidad y
  `/borrar-cuenta` (ver `PENDIENTE-LEGAL-Y-DEPLOY.md`).
