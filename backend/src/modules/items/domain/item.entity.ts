import type { HabitTarget, Time, Weekday } from '../../../core/domain/types';

// Entidad de dominio Item (unifica bloques de rutina y hábitos).
export interface ItemEntity {
  id: string;
  userId: string;
  text: string;
  startTime: Time | null;
  endTime: Time | null;
  reminderTime: Time | null;
  date: string | null; // "YYYY-MM-DD" — evento de fecha fija (solo calendario)
  days: Weekday[] | null;
  tag: string | null;
  isHabit: boolean;
  order: number;
  archived: boolean;
  createdAt: Date;
  target: HabitTarget | null;
  tags: string[]; // nombres de tag adjuntos (vía item_tags); [] si ninguno
}

// Datos para crear/editar (sin id/userId/createdAt). En PATCH todos son
// opcionales; en create el DTO HTTP garantiza `text`.
export interface ItemData {
  id?: string;
  createdAt?: string;
  text?: string;
  startTime?: string | null;
  endTime?: string | null;
  reminderTime?: string | null;
  date?: string | null;
  days?: Weekday[] | null;
  tag?: string | null;
  isHabit?: boolean;
  order?: number;
  archived?: boolean;
  target?: HabitTarget | null;
}
