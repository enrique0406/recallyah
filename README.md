# Recallyah

App de **rutinas, hábitos y notas** (MVP móvil). Lazy-first: crear cualquier cosa es
1 tap + 1 línea de texto; la estructura emerge de campos opcionales y #tags.

Construida según `SPEC.md` como **PWA web** (corre en el navegador hoy, instalable como
app después). Local-first, sin backend, sin IA.

## Correr

```bash
npm install
npm run dev          # abre http://localhost:5173 (o el puerto libre que indique)
```

Otros comandos:

```bash
npm run build        # type-check + build de producción (genera PWA en dist/)
npm run preview      # sirve el build de producción
node smoke.mjs       # smoke test E2E con Playwright (requiere el dev server arriba)
```

> El `smoke.mjs` asume el dev server en el puerto `5180`. Ajustá la URL si usás otro.

## Responsive

- **Móvil (< 768px):** layout mobile-first del SPEC — tab bar inferior, una mano.
- **Tablet (≥ 768px):** la tab bar pasa a **barra lateral** (íconos + label) y el
  contenido se centra en una columna legible en vez de estirarse.
- **Escritorio (≥ 1024px):** barra lateral ancha con etiquetas, ventana enmarcada
  centrada, grid de notas a 3 columnas.

Todo vía media queries en `index.css`; no hay JS de layout. Modo claro/oscuro automático
según el sistema (`prefers-color-scheme`).

## Stack

- **Vite + React + TypeScript** — PWA mobile-first.
- **Zustand** — estado en memoria.
- **Framer Motion** — swipe, long-press + drag para reordenar, animaciones.
- **react-router-dom** — navegación entre tabs y detalles.
- **vite-plugin-pwa** — manifest + service worker (instalable / offline).

## Arquitectura

```
src/
  domain/         Lógica pura, sin React. El cerebro del SPEC.
    types.ts        Item, Note, Completion, HabitTarget (§4)
    dates.ts        Utilidades de fecha local (DayKey, weekdays)
    lens.ts         Las 4 lentes emergen de time/days (§4)
    metrics.ts      Racha, mejor racha, consistencia 30d, cumplimiento, heatmap (§5)
    templates.ts    Plantillas del empty state (§6.1)
  data/
    repository.ts   <- PUNTO DE CAMBIO PARA EL BACKEND (ver abajo)
    store.ts        Store Zustand que delega persistencia al repository
  components/     UI reutilizable (tarjetas, sheet, heatmap, anillo, gestos...)
  screens/        Una pantalla por archivo (Rutinas, Habitos, Notas + detalles)
```

### Modelo de datos clave (§4)

`Item` unifica bloques de rutina **y** hábitos. El "tipo" de rutina **no es un campo**:
emerge de `time`/`days` (ver `domain/lens.ts`). Un mismo `Item` con `isHabit: true`
aparece en Rutinas (bloque del día) y en Hábitos (con su racha). No se duplica el dato.

`Completion` = un registro por `(item, día)`; sirve tanto para palomear el bloque de hoy
como para calcular rachas.

## Persistencia y migración a MySQL

Hoy todo es **local-first**: `data/repository.ts` implementa `LocalRepository` sobre
`localStorage`. Toda lectura/escritura de datos pasa por la interfaz `Repository`.

Para conectar un backend con MySQL más adelante **no se toca la UI**:

1. Creás un `ApiRepository implements Repository` que hable con tu API REST
   (que a su vez persiste en MySQL).
2. Cambiás **una línea** al final de `repository.ts`:

   ```ts
   export const repository: Repository = new ApiRepository('https://api.tu-dominio.com');
   ```

> Nota: MySQL es una base de datos de servidor, no corre en el navegador. Necesita una
> API intermedia. El demo actual no la requiere.

## Cobertura del SPEC

- [x] Crear item en <= 2 taps (FAB + texto + Guardar).
- [x] 4 lentes (Hoy/Semana/Horario/Libre) sobre la misma tabla `Item`.
- [x] El "tipo" se deriva de `time`/`days`; no hay campo `type` editable.
- [x] Swipe derecha palomea (animación + haptic) y persiste `Completion`.
- [x] Toggle "Seguir como hábito" -> aparece en Hábitos con racha.
- [x] Racha, mejor racha, consistencia 30d y cumplimiento de hoy (§5).
- [x] Heatmap refleja `Completion` y permite corregir días pasados (tap en celda).
- [x] Notas: captura sin título, markdown-lite, filtro por #tag, búsqueda.
- [x] Persistencia local entre sesiones (`localStorage`).
- [x] Empty states con plantillas / caja de captura, nunca formulario vacío.

Fuera de alcance (§9): cuentas/sync, IA, social, calendario externo, notificaciones push.
