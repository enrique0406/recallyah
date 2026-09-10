# Cambios: creador de hábitos, contador y cronómetro

Fecha: 2026-09-10  
Rama: `scaffold/monorepo-mobile`

## Qué se arregló

### Asistente IA (plan gratis)
Al generar por 4.ª vez, el aviso de límite diario era correcto, pero la app se quedaba trabada. Causa: se abría la hoja Pro encima del modal del asistente. Ahora se cierra el asistente y el teclado, se espera la animación y recién entonces se muestra Pro.

### Etiquetas (mantener apretado)
Mantener una etiqueta para cambiar color/estilo no funcionaba dentro del formulario porque había dos `Modal` nativos superpuestos. El picker de estilo ahora se abre **dentro de la misma hoja** de crear/editar.

## Formulario + hábito / rutina

Se simplificó `CreateSheet` **sin cambiar el diseño** (chips, switches, tipografía).

- Arriba: **Hábito** o **Rutina**.
- Nombre, **veces** (1–10) y **duración opcional** (10–60 min, o sin cronómetro).
- Hora y días siguen en el formulario principal → Libre / Horario / Semanal / Agenda se siguen derivando solos (no hay selector nuevo).
- Recordatorio, hora de fin y etiquetas van en **Más opciones**.

## Contador y cronómetro

- Sin duración: el check funciona igual que antes (`+/−` o toggle).
- Con duración: `1 de 2` → **Iniciar** → cuenta regresiva → se completa → `2 de 2`.
- Un solo cronómetro a la vez. Cancelar no suma la repetición.
- Hábitos y rutinas pueden usar veces + duración. Los eventos de calendario no.

## Persistencia (backend)

El mobile ya llamaba `POST /completions/set`, pero el backend solo tenía `toggle` y las completions no tenían `count`. Eso se alineó:

- `completions.count` (default 1)
- `completions.timerEndsAt` (sesión en curso)
- `items.repDurationMin` (minutos por repetición, opcional)
- Endpoint `POST /api/completions/set`
- El snapshot (`GET /api/data`) ahora devuelve `count`, `timerEndsAt` y `repDurationMin`

Migración: `backend/prisma/migrations/20260910020000_completion_count_timer/`

Hay que aplicarla en el servidor (`prisma migrate deploy`) antes de probar en device.

## Notificaciones del cronómetro

- **Android:** notificación persistente con cronómetro nativo (módulo `modules/timer-foreground`). Requiere **rebuild nativo** (`expo prebuild` / EAS), no alcanza un OTA de JS.
- **iOS:** aviso local cuando termina la repetición. No se reactivaron widgets ni Live Activities.

Los recordatorios de hora ya no usan `cancelAll`: así no se borra el aviso de fin del cronómetro.

## Cómo probar

1. Aplicar la migración del backend.
2. Plan gratis: 4.ª generación por IA → aviso de límite y la app sigue usable.
3. Crear rutina/hábito con 2 veces y 30 min → Iniciar → ver cuenta → al terminar debe quedar 1/2 y luego se puede iniciar la segunda.
4. Lo mismo sin duración: el contador `+/−` como antes.
5. En el formulario, mantener apretada una etiqueta existente → color y estilo.
6. Android (build nativo): al salir de la app el cronómetro sigue en la bandeja; Cancelar no suma.

## Archivos principales

- `apps/mobile/src/features/routines/CreateSheet.tsx`
- `apps/mobile/src/features/habits/HabitCounterSheet.tsx`
- `apps/mobile/src/features/habits/TimerSync.tsx`
- `apps/mobile/src/features/assistant/AssistantSheet.tsx`
- `apps/mobile/modules/timer-foreground/`
- `backend/src/modules/completions/`
- `packages/schemas/src/data.ts`
