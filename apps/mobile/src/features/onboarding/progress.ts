export const META_DIAS = 90;
export const META_SEMANAS = 13;

export interface GoalProgress {
  daysDone: number;
  daysTotal: number;
  weeksDone: number;
  weeksTotal: number;
  ratio: number;
  arrived: boolean;
}

const DAY_MS = 86_400_000;

export function goalProgress(completadoEn: string, now = new Date()): GoalProgress | null {
  const start = Date.parse(completadoEn);
  if (!Number.isFinite(start)) return null;
  const elapsed = Math.floor((now.getTime() - start) / DAY_MS);
  const daysDone = Math.min(META_DIAS, Math.max(0, elapsed));
  const arrived = elapsed >= META_DIAS;
  const weeksDone = arrived ? META_SEMANAS : Math.min(META_SEMANAS - 1, Math.floor(daysDone / 7));
  return {
    daysDone,
    daysTotal: META_DIAS,
    weeksDone,
    weeksTotal: META_SEMANAS,
    ratio: daysDone / META_DIAS,
    arrived,
  };
}

/** Clave de la tarjeta semanal. Cambia al cerrar una semana o al llegar. */
export function goalToastKey(progress: GoalProgress): string | null {
  if (progress.arrived) return "arrived";
  if (progress.weeksDone < 1) return null;
  return `w${progress.weeksDone}`;
}

export const SEMANAS_MENSAJES = 12;
export const LLEGADA_MENSAJES = 6;

/** Semana 1 → índice 0 … semana 12 → índice 11. */
export function weekMessageIndex(weeksDone: number): number {
  return Math.max(0, Math.min(SEMANAS_MENSAJES - 1, weeksDone - 1));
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
