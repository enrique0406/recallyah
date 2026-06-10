import { useEffect, useMemo, useState } from 'react';
import type { Item } from '../domain/types';
import { useStore } from './store';
import { bestStreak, consistency30d, currentStreak } from '../domain/metrics';
import { connectionStreak, fulfilledDayCount, petPoints } from '../domain/pet';
import { apiFetch } from './http';

// Métricas calculadas en el BACKEND (/metrics/*), con fallback al cálculo local
// para render instantáneo y soporte offline. Como el algoritmo es el mismo en
// ambos lados, el valor coincide; el backend descarga el trabajo pesado del
// cliente (mejor racha escanea cientos de días).

export interface ItemMetrics {
  currentStreak: number;
  bestStreak: number;
  consistency30d: number;
}

export function useItemMetrics(item: Item | undefined): ItemMetrics {
  const completions = useStore((s) => s.completions);

  const local = useMemo<ItemMetrics>(() => {
    if (!item) return { currentStreak: 0, bestStreak: 0, consistency30d: 0 };
    return {
      currentStreak: currentStreak(item, completions),
      bestStreak: bestStreak(item, completions),
      consistency30d: consistency30d(item, completions),
    };
  }, [item, completions]);

  const [remote, setRemote] = useState<ItemMetrics | null>(null);
  const compCount = item
    ? completions.filter((c) => c.itemId === item.id).length
    : 0;
  const targetKey = item ? JSON.stringify(item.target ?? null) : '';

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!item) {
      setRemote(null);
      return;
    }
    let alive = true;
    apiFetch<ItemMetrics>(`/metrics/item/${item.id}`)
      .then((m) => {
        if (alive)
          setRemote({
            currentStreak: m.currentStreak,
            bestStreak: m.bestStreak,
            consistency30d: m.consistency30d,
          });
      })
      .catch(() => {
        if (alive) setRemote(null); // offline → usa local
      });
    return () => {
      alive = false;
    };
    // Refetch cuando cambian las completions del item o su objetivo.
  }, [item?.id, compCount, targetKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return remote ?? local;
}

export interface PetMetrics {
  fulfilledDayCount: number;
  connectionStreak: number;
  points: number;
}

export function usePetMetrics(): PetMetrics {
  const completions = useStore((s) => s.completions);
  const appDays = useStore((s) => s.appDays);

  const local = useMemo<PetMetrics>(
    () => ({
      fulfilledDayCount: fulfilledDayCount(completions),
      connectionStreak: connectionStreak(appDays),
      points: petPoints(completions),
    }),
    [completions, appDays],
  );

  const [remote, setRemote] = useState<PetMetrics | null>(null);

  useEffect(() => {
    let alive = true;
    apiFetch<PetMetrics>('/metrics/pet')
      .then((m) => {
        if (alive) setRemote(m);
      })
      .catch(() => {
        if (alive) setRemote(null);
      });
    return () => {
      alive = false;
    };
  }, [completions.length, appDays.length]);

  return remote ?? local;
}
