// Tipos de dominio compartidos en el backend.
// Espejo de src/domain/types.ts del frontend (identificadores en inglés).

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo ... 6 = sábado
export type DayKey = string; // "YYYY-MM-DD"
export type Time = string; // "HH:mm"

export type GeckoType = 'princesa' | 'mago' | 'ninja';
export type Gender = 'f' | 'm';
export type HabitTargetType = 'daily' | 'days_per_week' | 'specific_days';

export interface HabitTarget {
  type: HabitTargetType;
  count?: number;
  days?: Weekday[];
}
