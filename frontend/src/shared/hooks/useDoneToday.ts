import { useMemo } from 'react';
import { useStore } from '@/data/store';
import { todayKey } from '@/domain/dates';

// Set de itemIds completados en un día (hoy por defecto). Antes este patrón
// estaba DUPLICADO en HabitsScreen, RoutinesScreen y CalendarScreen.
export function useDoneToday(day: string = todayKey()): Set<string> {
  const completions = useStore((s) => s.completions);
  return useMemo(
    () => new Set(completions.filter((c) => c.day === day).map((c) => c.itemId)),
    [completions, day],
  );
}
