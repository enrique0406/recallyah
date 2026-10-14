// Lógica de dominio de la mascota (gecko de racha) — versión SIMPLE.
// Copy en español; identificadores en inglés (igual que el resto del dominio).
import type { Completion, DayKey, Gender, GeckoType, PetState } from './types';
import { addDays, toDayKey } from './dates';

// Días cumplidos necesarios para que el huevo eclosione.
export const INCUBATION_DAYS = 3;

// Estado inicial: huevo sin incubar.
export const EMPTY_PET: PetState = {
  eclosionado: false,
  tipo: null,
  fase: 0,
  nacidoEl: null,
  puntos: 0,
};

// ---------------------------------------------------------------------------
// Incubación del huevo = cantidad de DÍAS distintos en que se abrió la app.
// El huevo se incuba 2 días; al 3.º día que se abre la app, nace el gecko.
// Depende SOLO de los días (no de eventos ni hábitos). Nunca baja.
// ---------------------------------------------------------------------------
export function incubationDayCount(appDays: DayKey[]): number {
  return appDays.length; // appDays ya son días distintos
}

// ---------------------------------------------------------------------------
// Selección del tipo al nacer, con SESGO por género (espejo del backend, que
// es la fuente de verdad):
//   - f (mujer)  → lo ideal es princesa (80%); chance menor de mago/ninja.
//   - m (hombre) → los otros dos (mago/ninja, 50/50); nunca princesa.
//   - sin dato   → reparto parejo 1/3 entre los tres.
// ---------------------------------------------------------------------------
export function pickGeckoType(gender?: Gender): GeckoType {
  const r = Math.random();
  if (gender === 'f') {
    if (r < 0.8) return 'princesa';
    return r < 0.9 ? 'mago' : 'ninja';
  }
  if (gender === 'm') {
    return r < 0.5 ? 'mago' : 'ninja';
  }
  if (r < 1 / 3) return 'princesa';
  return r < 2 / 3 ? 'mago' : 'ninja';
}

// Nombre visible del gecko (en PR es el tipo capitalizado).
const GECKO_NAMES: Record<GeckoType, string> = {
  princesa: 'Princesa',
  mago: 'Mago',
  ninja: 'Ninja',
  duende: 'Duende',
};
export function geckoName(tipo: GeckoType | null): string {
  return tipo ? GECKO_NAMES[tipo] : '';
}

// ---------------------------------------------------------------------------
// COLECCIÓN / PROGRESIÓN de geckos:
// Tenés un gecko a la vez; al COMPLETARLO (llegar al tope de fase 3, 2700 pts) se
// desbloquea el SIGUIENTE y así con los 3. El orden arranca con el tipo nacido
// (pet.tipo) y sigue una secuencia fija; los desbloqueos se derivan de los
// puntos (no se guardan en DB). 2700 puntos = un gecko completo.
// ---------------------------------------------------------------------------
const GECKO_SEQUENCE: GeckoType[] = ['princesa', 'mago', 'ninja'];
export const GECKO_SPAN = 2700; // = MAX_POINTS: puntos para completar un gecko

// Orden de desbloqueo para este usuario: su tipo nacido primero, luego el resto.
export function geckoOrder(first: GeckoType | null): GeckoType[] {
  if (!first) return [];
  return [first, ...GECKO_SEQUENCE.filter((g) => g !== first)];
}

// Cuántos geckos están desbloqueados según los puntos (1..3).
export function unlockedGeckoCount(points: number): number {
  return Math.min(GECKO_SEQUENCE.length, Math.floor(points / GECKO_SPAN) + 1);
}

// Puntos DENTRO del gecko actual (el último desbloqueado), 0..2700.
export function withinGeckoPoints(points: number): number {
  return points - (unlockedGeckoCount(points) - 1) * GECKO_SPAN;
}

// ---------------------------------------------------------------------------
// Racha de CONEXIÓN: días consecutivos (terminando hoy) en que se abrió la app.
// No rompe si hoy aún no se registró: arranca desde ayer.
// ---------------------------------------------------------------------------
export function connectionStreak(appDays: DayKey[]): number {
  const set = new Set(appDays);
  let cursor = new Date();
  if (!set.has(toDayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    if (!set.has(toDayKey(cursor))) break;
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

// ---------------------------------------------------------------------------
// Puntos de progreso del gecko. La mascota crece con TODO lo que completás, no
// solo con hábitos (rutinas Y hábitos suman).
//
// El SERVIDOR es la fuente de verdad: los persiste en `pet_states` cada vez que
// se marca algo. Acá se recalculan en local igual, y a propósito: el resync tras
// una escritura está debounceado, así que sin esto la barra del gecko no se
// movería hasta el siguiente snapshot. Es una estimación optimista que converge
// con el server porque la fórmula es la misma y determinista.
//
// ⚠️ ARCHIVO GEMELO — la misma fórmula vive en:
//     backend/src/core/domain/pet-points.ts              (fuente de verdad)
//     recallyah-mono/apps/mobile/src/domain/pet.ts       (móvil)
// La guardia contra el drift es `pet-sync.test.ts`, al lado de este archivo.
// ---------------------------------------------------------------------------

// Rendimientos decrecientes POR DÍA: los primeros eventos del día valen mucho,
// los siguientes cada vez menos. El plan gratis topa en 10 items, así que un
// usuario gratis vive entero en el primer tramo; el escalón existe para que un
// Pro con 40 eventos no compre progresión inflando la lista.
export const POINT_TIERS = [
  { hasta: 10, puntos: 10 },
  { hasta: 20, puntos: 5 },
  { hasta: Infinity, puntos: 2 },
] as const;

// Puntos que producen `n` eventos completados en UN día.
export function pointsForDay(n: number): number {
  if (n <= 0) return 0;
  let total = 0;
  let desde = 0;
  for (const tramo of POINT_TIERS) {
    if (n <= desde) break;
    total += (Math.min(n, tramo.hasta) - desde) * tramo.puntos;
    desde = tramo.hasta;
  }
  return total;
}

// Se agrupa por día y se aplican los tramos. Se cuenta 1 evento por FILA, no por
// `count`: un hábito marcado 5 veces en el día sigue siendo un evento (es como
// funcionaba antes y no cambia en este paso).
export function petPoints(completions: Completion[]): number {
  const porDia = new Map<string, number>();
  for (const c of completions) porDia.set(c.day, (porDia.get(c.day) ?? 0) + 1);
  let total = 0;
  for (const n of porDia.values()) total += pointsForDay(n);
  return total;
}

// Umbrales de puntos por fase (acumulados):
//   Fase 1: 0–900 · Fase 2: 900–1800 · Fase 3: 1800–2700 (tope).
// Los tres tramos miden LO MISMO (900); antes eran 800/800/1100.
export const PHASE_BOUNDS = [0, 900, 1800, 2700] as const;
export const MAX_POINTS = PHASE_BOUNDS[3]; // 2700

// Fase actual (1, 2 o 3) según los puntos acumulados.
export function geckoPhase(points: number): number {
  if (points >= PHASE_BOUNDS[2]) return 3;
  if (points >= PHASE_BOUNDS[1]) return 2;
  return 1;
}

// Puntos en que TERMINA la fase actual (80 / 160 / 270) — meta de la barra.
export function phaseTarget(points: number): number {
  return PHASE_BOUNDS[geckoPhase(points)];
}

// Progreso 0..1 dentro de la fase actual (para la barra).
export function phaseProgress(points: number): number {
  const phase = geckoPhase(points);
  const start = PHASE_BOUNDS[phase - 1];
  const end = PHASE_BOUNDS[phase];
  const p = Math.min(points, MAX_POINTS);
  return Math.max(0, Math.min(1, (p - start) / (end - start)));
}
