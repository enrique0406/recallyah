// Modelo de datos — §4 del SPEC.
// Tipos en inglés; la UI y el copy van en español.

export type ID = string; // uuid
export type ISODate = string; // "2026-06-04T12:30:00Z"
export type DayKey = string; // "2026-06-04" (un cumplimiento máximo por día)
export type Time = string; // "06:30" formato HH:mm 24h
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo ... 6 = sábado

export type HabitTargetType = 'daily' | 'days_per_week' | 'specific_days';

export interface HabitTarget {
  type: HabitTargetType;
  count?: number; // para days_per_week (ej. 3)
  days?: Weekday[]; // para specific_days
}

// Unifica bloques de rutina Y hábitos.
export interface Item {
  id: ID;
  text: string; // "Ir al gym"
  startTime?: Time; // hora de inicio; si está → entra en la lente Horario
  endTime?: Time; // hora de fin (opcional)
  days?: Weekday[]; // si está → entra en la lente Semanal
  tag?: string; // "salud" (sin el #). Primitivo de organización.
  isHabit: boolean; // ascendido a hábito (rastrea racha)
  target?: HabitTarget; // solo si isHabit
  order: number; // orden manual (drag)
  createdAt: ISODate;
  archived: boolean; // soft delete / "pausar"
}

// Un registro por (item, día). Sirve para "palomeé el bloque de hoy"
// y para la racha del hábito.
export interface Completion {
  id: ID;
  itemId: ID;
  day: DayKey;
}

export interface Note {
  id: ID;
  body: string; // markdown-lite
  tag?: string;
  pinned: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

// Las 4 lentes derivadas de time/days (§4). NO es un campo guardado.
export type Lens = 'libre' | 'horario' | 'semanal' | 'agenda';

// Pills de la pantalla Rutinas (§6.1).
export type RoutineFilter = 'hoy' | 'semana' | 'horario' | 'libre';
