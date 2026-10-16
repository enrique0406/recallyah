import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { SNAPSHOT_KEY, fetchSnapshot } from "./api";
import { connectionStreak, streakDays } from "../../domain/pet";

const NO_APP_DAYS: string[] = [];

// Racha de la llama de Rutinas: DÍAS SEGUIDOS abriendo la app (como Duolingo).
// Es la misma cuenta que muestra el gecko (`connStreak` de usePet), sacada del
// mismo snapshot, pero sin arrastrar todo lo demás de la mascota.
// `today` entra en las deps para que el número se recalcule al pasar la medianoche.
export function useConnStreak(today: string): number {
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const appDays = data?.appDays ?? NO_APP_DAYS;
  const saves = data?.streakSaves ?? NO_APP_DAYS;
  // Los días salvados (protector) cuentan como días en la app.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => connectionStreak(streakDays(appDays, saves)), [appDays, saves, today]);
}
