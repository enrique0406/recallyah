# Recallyah Board vs. Recallyah Admin — relación y arquitectura

Investigación de código (23 oct 2026): qué es cada panel, cómo se relacionan, y
mejoras posibles para el control de gimnasios y la escalabilidad del sistema.

## 1. Qué es cada uno

Hay **un solo backend** (`recallyah/backend`, NestJS + Prisma) y **tres
frontends** que le pegan por HTTP. Dos de ellos son los que nos ocupan:

| | **Recallyah Board** (`recallyah-gym/`) | **Recallyah Admin** (`recalia-admin/`) |
|---|---|---|
| Para quién | El **dueño/encargado de UN gimnasio** (cliente de Recallyah) | **El equipo de Recallyah** (Oscar y encargados regionales) |
| Qué gestiona | Su propio negocio: socios, rutinas, clases, medidas, cobros a SUS clientes, equipo propio | TODOS los negocios: alta de cuentas, qué le cobra Recallyah a cada uno, cobros recibidos, adopción de la app |
| Alcance de datos | 1 gym a la vez (aislado) | N gyms (vista de plataforma) |
| Login | Cuenta del gym (`gym_staff`) | Email en `ADMIN_READ_EMAILS`/`ADMIN_BILLING_EMAILS` |
| Rutas backend | `/gym/*` | `/admin/gym-board/*` |
| Guard | `GymGuard` (aísla por `X-Gym-Id` + `gym_staff`) | `AdminGuard` (+ `AdminRoles`, por región CR/MX) |
| Deploy | Vercel propio, puerto dev 5191 | Vercel propio, puerto dev 5190 |
| Repo git | `oscarwuwu2007/recallyah-gym` (recién creado) | `oscarwuwu2007/recallyah-admin` |

**En una frase:** Board es el *producto* que cada gimnasio usa a diario;
Admin es la *consola interna* con la que Recallyah opera el negocio de
vender Board a gimnasios (altas, planes, cobros, salud de cuentas).

Dentro de Admin, el sidebar lo deja explícito con dos grupos (`src/app/nav.ts`):
`group: 'app'` (la app de personas) y `group: 'board'` (gimnasios) — Admin es
hoy el panel de control de **ambos** productos de Recallyah, no solo de Board.

## 2. Cómo se conectan en el backend

Mismo módulo (`backend/src/modules/gyms/`), dos superficies separadas:

- **Board usa** (`gym.controllers.ts`, guard `GymGuard`):
  `gym-members`, `gym-routines`, `gym-classes`, `gym-health`, `gym-settings`
  (lo propio), `gym-invites`, `gym-join`, `gym-audit` (su propio log).
- **Admin usa** (`gym-platform.controller.ts`, guard `AdminGuard`):
  `GymPlatformService` (altas de negocio, catálogo de planes `GymPlatformPlan`,
  cobros `GymPlatformPayment`) + `GymSettingsService.listGymsForAdmin`
  (seguimiento/semáforo de cada gym).

`GymGuard` resuelve el tenant desde el header `X-Gym-Id` cruzado contra
`gym_staff` (nunca confía en lo que venga en el body/URL) — aislamiento
multi-tenant correcto. `AdminGuard` en cambio no aísla por tenant: opera
sobre todos los gyms a la vez, filtrando opcionalmente por región.

Dato interesante encontrado en el código: **Admin puede crear la cuenta del
dueño de un gym** (`NewGymModal` → `createGymAdmin`) y ese dueño entra
después a **Board** con esa cuenta — es el único punto de acoplamiento real
entre los dos frontends (uno aprovisiona, el otro es lo que el aprovisionado
usa).

25 modelos Prisma viven bajo este dominio (`Gym`, `GymStaff`, `GymBranch`,
`GymMember`, `GymPlan`, `GymPlatformPlan`, `GymPlatformPayment`, `GymClass*`,
`GymRoutine*`, `GymAuditLog`, `GymLoginEvent`, etc.) — es, de lejos, el
dominio más grande del backend.

## 3. Por qué el repo se desincronizó (contexto, no arquitectura)

Mencionado para que quede documentado junto a esto: el 19 de octubre se hizo
el mismo trabajo dos veces en paralelo (local y Cursor Web) desde el mismo
commit base, sin sincronizar entre medio. Se resolvió con un merge (commit
`c4d6832`) sin pérdida de código; detalle completo en el historial de chat,
no repetido aquí.

## 4. Riesgos y mejoras — control de gimnasios

1. **`GymPlatformService.board()` no pagina.** Carga TODOS los gyms con sus
   sedes y TODOS sus socios (`members: { where: { deletedAt: null } }`, sin
   `take`) en cada visita a cualquier pestaña de `/gyms/*` en Admin. Con
   decenas de gyms no se nota; con cientos, cada click en el sidebar va a
   volverse lento y pesado (payload + tiempo de query). Mismo problema en
   `GymSettingsService.listGymsForAdmin` (usado por "Seguimiento").
   → **Mejora:** paginar por página/scroll, o al menos separar "lista liviana"
   (nombre, estado, semáforo) de "detalle pesado" (que ya existe como
   `GymDetail`, pero Admin igual precarga todo en el `board()` inicial).

2. **`gymPlatformPayment.findMany()` sin límite de fecha** (en `board()`) —
   trae el historial de cobros completo de todos los gyms desde el día 1
   para calcular `collected`. Esto solo crece. → agregar agregación en SQL
   (`groupBy`/`sum`) en vez de traer filas y sumar en JS, y limitar el detalle
   (`payments`) a los últimos N meses con "ver más" en vez de 200 fijo.

3. **Tres servicios de push separados** (`gym-push`, `gym-due-push`,
   `gym-class-push`, 53-67 líneas cada uno) con estructura casi idéntica.
   → Si crece un cuarto caso, vale la pena un `GymPushService` genérico
   parametrizado por tipo de evento, en vez de triplicar el patrón otra vez.

4. **No hay límite real de tamaño por gym en `board()`**: si un gimnasio
   tiene 5,000 socios, esa sola fila ya trae 5,000 registros de `members`
   solo para contar activos. → mover el conteo a `_count`/`groupBy` en SQL
   (ya se hace así en `listGymsForAdmin` con `_count`, pero NO en
   `GymPlatformService.board()` — inconsistente entre los dos métodos que
   alimentan la misma pantalla).

5. **Cupos de personal (`staff-capacity.ts`) están bien diseñados** (función
   pura, sin I/O, fácil de testear) — no es un problema, es el patrón a
   repetir para la próxima regla de negocio de facturación.

## 5. Mejoras — arquitectura escalable / mantenibilidad

1. **Cliente HTTP triplicado.** `recalia-admin/src/lib/api.ts`,
   `recallyah-gym/src/lib/api.ts` y el equivalente en `recallyah/frontend`
   repiten casi línea por línea: `ApiError`, `messageOf()`, resolución de
   `API_URL`/`VITE_API_URL`. Los propios comentarios del código lo admiten
   ("el MISMO que usan la app y recalia-admin"). → candidato claro a paquete
   compartido (`@recallyah/api-client`) en un monorepo/workspace (pnpm
   workspaces, como ya existe en `recallyah-mono/`), en vez de copy-paste
   mantenido a mano en 3 repos.

2. **Tres repos git separados para tres frontends de un mismo producto**
   (`recallyah`, `recalia-admin`, `recallyah-gym`) más `recallyah-mono/`
   (monorepo pnpm para la app móvil) — hoy 4 lugares distintos con partes de
   "Recallyah". Funciona, pero cada uno necesita su propio
   `npm install`/`node_modules`/deploy, y cualquier contrato compartido con
   el backend (tipos de `GymBoard`, `BoardGym`, etc.) se duplica a mano en
   cada cliente. → a mediano plazo, mover Admin y Board como `apps/` dentro
   de `recallyah-mono` (ya tiene `pnpm-workspace.yaml` con `apps/*`) daría
   tipos compartidos del backend sin copiarlos, y un solo lockfile.

3. **Servicios grandes:** `gym-members.service.ts` (703 líneas) y
   `gym-settings.service.ts` (539 líneas) concentran mucha lógica no
   relacionada (p. ej. settings mezcla configuración de marca, cupos,
   recordatorios y el propio `listGymsForAdmin` de plataforma). → separar
   `listGymsForAdmin` a un servicio propio de "plataforma/reporting" en vez
   de vivir en `GymSettingsService`, que es conceptualmente "ajustes de UN
   gym".

4. **Sin caché para las pantallas de solo-lectura de Admin.** `board()` se
   recalcula entero (incluida la consulta cruzada contra `users` para
   adopción de app) en cada `reload()`. Con más gyms, esto se nota primero
   acá. → cache corto (30-60s) en el backend o `staleTime` en el fetch del
   frontend, ya que esta pantalla no necesita tiempo real.

5. **Nada de esto es urgente hoy** — con el volumen actual (CR + MX,
   decenas de negocios) todo corre bien, como lo confirman los 542 tests
   pasando y los builds limpios. Son los puntos a vigilar **antes** de un
   salto de escala (cientos de gyms o un tercer país), no refactors para
   hacer ya.

## 6. Resumen ejecutivo

- Board y Admin están **correctamente separados** por responsabilidad y por
  guard de seguridad (aislamiento multi-tenant real en Board). No hay
  mezcla de datos entre gyms, ni Admin puede ver los datos del backend sin
  pasar por `AdminGuard`.
- El acoplamiento entre ambos es mínimo y explícito: Admin crea la cuenta,
  Board la usa.
- El mayor riesgo de escalabilidad **no es de diseño sino de queries sin
  paginar/agregar** en el camino de Admin (`board()`, `listGymsForAdmin`,
  pagos). Son fixes localizados, no un replanteo de arquitectura.
- La mayor deuda de mantenibilidad es **la duplicación de cliente HTTP y de
  repos** entre los 3 frontends — consolidar en el monorepo existente
  (`recallyah-mono`) es la mejora de más impacto a futuro.
