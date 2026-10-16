// Puntos de progreso del gecko — FUENTE DE VERDAD.
//
// Vive acá, suelto de cualquier módulo, por la misma razón que `plan-limits.ts`: lo
// necesitan completions (al marcar), items (al borrar, que cascadea completions) y
// notifications (que lee la fase). Meterlo dentro de un módulo creaba ciclos de
// import y Nest no podía resolver las dependencias en el arranque.
//
// ⚠️ ARCHIVO GEMELO. La misma fórmula vive, calcada, en los dos clientes:
//     recallyah/frontend/src/domain/pet.ts        (web)
//     recallyah-mono/apps/mobile/src/domain/pet.ts (móvil)
// Los clientes la calculan en local para mover la barra al instante (el refetch del
// snapshot está debounceado 4s); el servidor es quien manda. Si las fórmulas dejan de
// coincidir, el usuario ve la barra saltar unos segundos después de cada palomeo.
// `frontend/src/domain/pet-sync.test.ts` es la guardia que lo impide.

// Rendimientos decrecientes POR DÍA: los primeros eventos del día valen mucho, los
// siguientes cada vez menos. El plan gratis topa en 10 items, así que un usuario
// gratis vive entero en el primer tramo; el escalón existe para que un Pro con 40
// eventos no compre progresión inflando la lista.
//
// `hasta` es el índice del último evento del tramo (inclusive). El último tramo es
// abierto (Infinity).
export const POINT_TIERS = [
  { hasta: 10, puntos: 10 },
  { hasta: 20, puntos: 5 },
  { hasta: Infinity, puntos: 2 },
] as const;

// Puntos que producen `n` eventos completados en UN día.
//
// Se cuenta 1 evento por FILA de completion, no por `completions.count`: un hábito
// marcado 5 veces en el día sigue siendo un evento. Es el comportamiento que ya
// existía y no cambia en este paso.
export function pointsForDay(n: number): number {
  if (n <= 0) return 0;
  let total = 0;
  let desde = 0; // eventos ya contados en tramos anteriores
  for (const tramo of POINT_TIERS) {
    if (n <= desde) break;
    const enEsteTramo = Math.min(n, tramo.hasta) - desde;
    total += enEsteTramo * tramo.puntos;
    desde = tramo.hasta;
  }
  return total;
}

// Puntos totales a partir de "cuántas completions tuvo cada día".
// El orden de los días da igual: cada día se puntúa por su cuenta.
export function totalPoints(perDayCounts: number[]): number {
  return perDayCounts.reduce((acc, n) => acc + pointsForDay(n), 0);
}

// Umbrales de puntos por fase (acumulados), DENTRO de un gecko:
//   Fase 1: 0–900 · Fase 2: 900–1800 · Fase 3: 1800–2700 (tope).
// Los tres tramos miden LO MISMO (900). Antes eran 800/800/1100 y la barra de
// la última fase pedía 1100 mientras las otras dos pedían 800: se leía como un
// error de cuentas. El tope del gecko no cambió.
export const PHASE_BOUNDS = [0, 900, 1800, 2700] as const;

// Completar un gecko = llegar al tope de la fase 3. Son el mismo número por
// definición: el último umbral de fase ES el span del gecko.
export const GECKO_SPAN = PHASE_BOUNDS[3]; // 2700
export const MAX_POINTS = GECKO_SPAN;

// Cuántos geckos hay en la colección (princesa, mago, ninja).
export const GECKO_COUNT = 3;

// Cuántos geckos están desbloqueados según los puntos totales (1..GECKO_COUNT).
export function unlockedGeckoCount(points: number): number {
  return Math.min(GECKO_COUNT, Math.floor(points / GECKO_SPAN) + 1);
}

// Puntos DENTRO del gecko actual (el último desbloqueado), 0..GECKO_SPAN.
export function withinGeckoPoints(points: number): number {
  return points - (unlockedGeckoCount(points) - 1) * GECKO_SPAN;
}

// Fase (1, 2 o 3) que corresponde a una cantidad de puntos DENTRO de un gecko.
export function geckoPhase(withinPoints: number): number {
  if (withinPoints >= PHASE_BOUNDS[2]) return 3;
  if (withinPoints >= PHASE_BOUNDS[1]) return 2;
  return 1;
}

// ── XP (Oscar, 15 oct 2026) ──────────────────────────────────────────────────
// Las XP son LO MISMO que los puntos de la barra del personaje. Desde XP_START_DAY
// cada completado suma XP por tipo: 5 por hábito y 10 por rutina (se cuenta al
// quedar COMPLETO: count >= veces por día). Lo anterior a esa fecha conserva los
// puntos que ya tenía (tramos de arriba): nadie gana ni pierde fase de golpe.
// TODO(Oscar): confirmar si los EVENTOS (fecha fija) dan XP; hoy 0.
export const XP_START_DAY = '2026-10-15';
export type XpKind = 'habit' | 'routine' | 'event';
export const XP_BY_KIND: Readonly<Record<XpKind, number>> = { habit: 5, routine: 10, event: 0 };

export function xpForKind(kind: XpKind): number {
  return XP_BY_KIND[kind];
}

/**
 * Último día que cuenta para XP y cofres: mañana en UTC (holgura de zona horaria).
 * Completar días FUTUROS no da premios (la app no deja, pero la API sí acepta).
 */
export function maxRewardDay(now: Date = new Date()): string {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
