import { apiFetch } from './http';
import type { HabitTarget, Weekday } from '../domain/types';
import i18n from '@/i18n/appI18n';
import { todayKey } from '../domain/dates';

// La IA SOLO extrae hábitos/rutinas a crear. Devuelve items listos para mapear
// al store (que los crea local + sync al backend). No conversa ni edita.
export interface ExtractedItem {
  text: string;
  kind?: 'habit' | 'routine' | 'event';
  isHabit: boolean;
  date?: string; // "YYYY-MM-DD" (solo eventos)
  steps?: { text: string; sets: number; reps?: number; durationSec?: number }[];
  startTime?: string;
  endTime?: string;
  days?: Weekday[];
  tag?: string;
  target?: HabitTarget;
}

export type ExtractResult =
  | { ok: true; items: ExtractedItem[] }
  | { ok: false; message: string };

// Límite de caracteres del texto que se manda (el backend también lo acota).
export const MAX_INPUT_CHARS = 500;

export function extractItems(
  text: string,
  existingTags: string[] = [],
): Promise<ExtractResult> {
  return apiFetch<ExtractResult>('/ai/extract', {
    method: 'POST',
    body: { text: text.slice(0, MAX_INPUT_CHARS), existingTags, language: i18n.language, today: todayKey() },
  });
}
