export interface CompletionEntity {
  id: string;
  userId: string;
  itemId: string;
  day: string; // "YYYY-MM-DD"
  count: number; // veces hechas ese día
  completedAt: Date | null; // momento de la primera marca (null en filas viejas)
}

export type ToggleStatus = 'on' | 'off';

export interface ToggleResult {
  status: ToggleStatus;
  completion: CompletionEntity | null; // presente si quedó 'on'
}
