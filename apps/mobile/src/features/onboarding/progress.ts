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
