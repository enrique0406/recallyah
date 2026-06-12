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
};
export function geckoName(tipo: GeckoType | null): string {
  return tipo ? GECKO_NAMES[tipo] : '';
}

// ---------------------------------------------------------------------------
// COLECCIÓN / PROGRESIÓN de geckos:
// Tenés un gecko a la vez; al COMPLETARLO (llegar al tope de fase 3, 270 pts) se
// desbloquea el SIGUIENTE y así con los 3. El orden arranca con el tipo nacido
// (pet.tipo) y sigue una secuencia fija; los desbloqueos se derivan de los
// puntos (no se guardan en DB). 270 puntos = un gecko completo.
// ---------------------------------------------------------------------------
const GECKO_SEQUENCE: GeckoType[] = ['princesa', 'mago', 'ninja'];
export const GECKO_SPAN = 270; // = MAX_POINTS: puntos para completar un gecko

// Orden de desbloqueo para este usuario: su tipo nacido primero, luego el resto.
export function geckoOrder(first: GeckoType | null): GeckoType[] {
  if (!first) return [];
  return [first, ...GECKO_SEQUENCE.filter((g) => g !== first)];
}

// Cuántos geckos están desbloqueados según los puntos (1..3).
export function unlockedGeckoCount(points: number): number {
  return Math.min(GECKO_SEQUENCE.length, Math.floor(points / GECKO_SPAN) + 1);
}

// Puntos DENTRO del gecko actual (el último desbloqueado), 0..270.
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
// Puntos de progreso del gecko: 1 punto por CADA evento completado (cualquier
// ítem — rutinas Y hábitos). Los puntos hacen evolucionar al gecko por FASES.
// Decisión de negocio: la mascota crece con TODO lo que completás, no solo con
// hábitos. Esta es la ÚNICA fuente de verdad de los puntos: se derivan en vivo
// del store del cliente (que ya tiene todas las completions del snapshot), sin
// round-trip al server.
// ---------------------------------------------------------------------------
export function petPoints(completions: Completion[]): number {
  return completions.length;
}

// Umbrales de puntos por fase (acumulados):
//   Fase 1: 0–80 · Fase 2: 80–160 · Fase 3: 160–270 (tope).
export const PHASE_BOUNDS = [0, 80, 160, 270] as const;
export const MAX_POINTS = PHASE_BOUNDS[3]; // 270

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
