// Copia de recallyah-mono/apps/mobile/src/features/onboarding (misma lógica en la app y la web).
export const META_DIAS = 90;
export const CICLO_DIAS = [7, 15, 30, 90, 180, 365] as const;
export type CicloDias = (typeof CICLO_DIAS)[number];

export interface GoalCycle {
  start: string;
  days: CicloDias;
}

export interface GoalProgress {
  daysDone: number;
  daysTotal: number;
  weeksDone: number;
  weeksTotal: number;
  ratio: number;
  arrived: boolean;
  cycleStart: string;
}

const DAY_MS = 86_400_000;

export function isCicloDias(n: number): n is CicloDias {
  return (CICLO_DIAS as readonly number[]).includes(n);
}

export function cycleFrom(profile: {
  completadoEn: string;
  cicloInicio?: string;
  cicloDias?: number;
}): GoalCycle | null {
  if (!profile.completadoEn) return null;
  const days = profile.cicloDias && isCicloDias(profile.cicloDias) ? profile.cicloDias : META_DIAS;
  const start = profile.cicloInicio?.trim() || profile.completadoEn;
  return { start, days };
}

export function goalProgress(
  profile: { completadoEn: string; cicloInicio?: string; cicloDias?: number } | string,
  now = new Date(),
): GoalProgress | null {
  const cycle = typeof profile === "string" ? cycleFrom({ completadoEn: profile }) : cycleFrom(profile);
  if (!cycle) return null;
  const startMs = Date.parse(cycle.start);
  if (!Number.isFinite(startMs)) return null;
  const elapsed = Math.floor((now.getTime() - startMs) / DAY_MS);
  const daysDone = Math.min(cycle.days, Math.max(0, elapsed));
  const arrived = elapsed >= cycle.days;
  const weeksUntilArrive = Math.max(1, Math.floor((cycle.days - 1) / 7));
  const weeksDone = arrived ? weeksUntilArrive + 1 : Math.min(weeksUntilArrive, Math.floor(daysDone / 7));
  return {
    daysDone,
    daysTotal: cycle.days,
    weeksDone,
    weeksTotal: weeksUntilArrive + 1,
    ratio: daysDone / cycle.days,
    arrived,
    cycleStart: cycle.start,
  };
}

/** Clave de la tarjeta. Incluye el ciclo para que un ciclo nuevo no herede el visto. */
export function goalToastKey(progress: GoalProgress): string | null {
  if (progress.arrived) return `arrived:${progress.cycleStart}`;
  return `w${progress.weeksDone}:${progress.cycleStart}`;
}

export const SEMANAS_MENSAJES = 12;
export const LLEGADA_MENSAJES = 6;

/** Reparte las 12 frases a lo largo de las semanas del ciclo actual. */
export function weekMessageIndex(weeksDone: number, weeksTotal: number): number {
  const lastWeekly = Math.max(1, weeksTotal - 1);
  const span = Math.max(1, lastWeekly - 1);
  const t = (Math.min(lastWeekly, Math.max(1, weeksDone)) - 1) / span;
  return Math.min(SEMANAS_MENSAJES - 1, Math.round(t * (SEMANAS_MENSAJES - 1)));
}

/** Elige un mensaje estable por usuario (no cambia si la tarjeta se remonta). */
export function pickStableIndex(seed: string, count: number): number {
  if (count <= 0) return 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % count;
}
