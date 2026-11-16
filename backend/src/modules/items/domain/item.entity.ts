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
  // Congelado por el plan (exceso tras bajar de Pro a Free). Se ve, conserva todo
  // su historial, pero no se puede completar ni editar. Viaja al cliente para que
  // pueda dibujar el candado y explicar por qué.
  frozen: boolean;
  // Viene de la rutina de un gimnasio: solo el gimnasio la puede cambiar.
  fromGym?: boolean;
  createdAt: Date;
  target: HabitTarget | null;
  // Minutos por repetición. Null = palomeo normal, sin cronómetro.
  repDurationMin: number | null;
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
  repDurationMin?: number | null;
}
