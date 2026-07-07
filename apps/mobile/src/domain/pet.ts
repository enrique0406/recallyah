// Lógica de dominio de la mascota (gecko de racha), portada de
// frontend/src/domain/pet.ts. SOLO lógica (sin sprites/frames): incubación,
// tipo, progresión por fases/puntos y racha de conexión. El backend es la
// fuente de verdad del estado del pet (llega en el snapshot); estos helpers
// derivan lo que la UI del PetZone necesita mostrar.
import type { Completion, GeckoType, Pet } from "@recallyah/schemas";
import { addDays, toDayKey } from "./dates";

export type Gender = "f" | "m";

// Días cumplidos para que el huevo eclosione.
export const INCUBATION_DAYS = 3;

// Estado inicial: huevo sin incubar.
export const EMPTY_PET: Pet = {
  eclosionado: false,
  tipo: null,
  fase: 0,
  nacidoEl: null,
  puntos: 0,
};

// Incubación del huevo = cantidad de días distintos en que se abrió la app.
export function incubationDayCount(appDays: string[]): number {
  return appDays.length;
}

// Selección del tipo al nacer, con sesgo por género (espejo del backend, fuente
// de verdad): f → princesa (80%); m → mago/ninja (50/50); sin dato → 1/3 c/u.
export function pickGeckoType(gender?: Gender): GeckoType {
  const r = Math.random();
  if (gender === "f") {
    if (r < 0.8) return "princesa";
    return r < 0.9 ? "mago" : "ninja";
  }
  if (gender === "m") {
    return r < 0.5 ? "mago" : "ninja";
  }
  if (r < 1 / 3) return "princesa";
  return r < 2 / 3 ? "mago" : "ninja";
}

const GECKO_NAMES: Record<GeckoType, string> = {
  princesa: "Princesa",
  mago: "Mago",
  ninja: "Ninja",
};
export function geckoName(tipo: GeckoType | null): string {
  return tipo ? GECKO_NAMES[tipo] : "";
}

// ---------------------------------------------------------------------------
// Colección / progresión: tenés un gecko a la vez; al completarlo (270 pts) se
// desbloquea el siguiente. El orden arranca con el tipo nacido.
// ---------------------------------------------------------------------------
const GECKO_SEQUENCE: GeckoType[] = ["princesa", "mago", "ninja"];
export const GECKO_SPAN = 270; // puntos para completar un gecko

export function geckoOrder(first: GeckoType | null): GeckoType[] {
  if (!first) return [];
  return [first, ...GECKO_SEQUENCE.filter((g) => g !== first)];
}

// Geckos desbloqueados según puntos (1..3).
export function unlockedGeckoCount(points: number): number {
  return Math.min(GECKO_SEQUENCE.length, Math.floor(points / GECKO_SPAN) + 1);
}

// Puntos dentro del gecko actual (0..270).
export function withinGeckoPoints(points: number): number {
  return points - (unlockedGeckoCount(points) - 1) * GECKO_SPAN;
}

// Racha de conexión: días consecutivos (terminando hoy) con la app abierta. No
// rompe si hoy aún no se registró: arranca desde ayer.
export function connectionStreak(appDays: string[]): number {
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

// Puntos de progreso: 1 por cada evento completado (rutinas Y hábitos).
export function petPoints(completions: Completion[]): number {
  return completions.length;
}

// Umbrales acumulados por fase: F1 0–80 · F2 80–160 · F3 160–270 (tope).
export const PHASE_BOUNDS = [0, 80, 160, 270] as const;
export const MAX_POINTS = PHASE_BOUNDS[3]; // 270

// Fase actual (1, 2 o 3) según puntos acumulados.
export function geckoPhase(points: number): number {
  if (points >= PHASE_BOUNDS[2]) return 3;
  if (points >= PHASE_BOUNDS[1]) return 2;
  return 1;
}

// Puntos en que termina la fase actual (meta de la barra).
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
