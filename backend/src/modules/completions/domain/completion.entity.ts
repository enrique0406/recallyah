export interface CompletionEntity {
  id: string;
  userId: string;
  itemId: string;
  day: string; // "YYYY-MM-DD"
  count: number;
  timerEndsAt: Date | null;
}

export type ToggleStatus = 'on' | 'off';

export interface ToggleResult {
  status: ToggleStatus;
  completion: CompletionEntity | null; // presente si quedó 'on'
}

export interface SetCompletionInput {
  itemId: string;
  day: string;
  count?: number;
  timerEndsAt?: Date | null;
}
