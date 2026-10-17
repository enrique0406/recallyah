import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot } from "@recallyah/schemas";
import { SNAPSHOT_KEY, setCompletionCount } from "./api";
import { scheduleSnapshotRefresh } from "../data/refresh";
import { COINS_KEY } from "../coins/api";
import { showReward } from "../../shell/RewardToast";
import { xpOfItem, XP_START_DAY } from "../../domain/pet";
import { timesPerDayOf } from "../../domain/lens";
import { CHESTS_KEY, fetchChests, type ChestsState } from "../chests/api";
import { showChests } from "../chests/ChestScreen";
import { writeStepCount } from "../routines/steps";
import { INVENTORY_KEY, activeMultiplier, type InventoryState } from "../inventory/api";
import { todayKey } from "./dates";
import { checkPetMilestone } from "./PetModals";

interface Vars {
  itemId: string;
  day: string;
  count: number;
  timerEndsAt?: string | null;
  /** Lo pide un mini hábito: no volver a tocar los mini hábitos de la rutina. */
  fromSteps?: boolean;
}

export function useSetCount(): (
  itemId: string,
  day: string,
  count: number,
  timerEndsAt?: string | null,
  fromSteps?: boolean,
) => void {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ itemId, day, count, timerEndsAt }: Vars) =>
      setCompletionCount(itemId, day, count, timerEndsAt),
    onMutate: async ({ itemId, day, count, timerEndsAt, fromSteps }: Vars) => {
      const wasFetching = qc.getQueryState(SNAPSHOT_KEY)?.fetchStatus === "fetching";
      await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
      const previous = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
      const next = Math.max(0, Math.round(count));
      // +XP al quedar COMPLETO (5 hábito · 10 rutina), con el personaje.
      const it = previous?.items.find((x) => x.id === itemId);
      const prevCount = previous?.completions.find((c) => c.itemId === itemId && c.day === day)?.count ?? 0;
      // Rutina grande marcada/desmarcada → sus mini hábitos igual (Oscar, 15 oct:
      // "si marca la rutina grande se completa todo").
      if (it && !it.isHabit && !it.date && !fromSteps) {
        const target = timesPerDayOf(it);
        const done = prevCount >= target;
        if (done !== next >= target) {
          for (const s of (previous?.steps ?? []).filter((x) => x.itemId === itemId)) {
            const have = previous?.stepCompletions?.find((c) => c.stepId === s.id && c.day === day)?.count ?? 0;
            const want = next >= target ? s.sets : 0;
            if (have !== want) writeStepCount(qc, s.id, day, want);
          }
        }
      }
      // Rutina recién completada → después se muestra el progreso del cofre.
      let routineDone = false;
      if (it && day >= XP_START_DAY) {
        const target = timesPerDayOf(it);
        if (prevCount < target && next >= target) {
          // Con poción activa (solo hoy), el XP extra igual que el servidor.
          const base = xpOfItem(it);
          const mult = day === todayKey() ? activeMultiplier(qc.getQueryData<InventoryState>(INVENTORY_KEY)) : 1;
          const xp = base + Math.max(0, Math.round(base * (mult - 1)));
          showReward({ xp, puntos: (previous?.pet?.puntos ?? 0) + xp });
          routineDone = !it.isHabit && !it.date;
        }
      }
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (curr) => {
        if (!curr) return curr;
        const others = curr.completions.filter(
          (c) => !(c.itemId === itemId && c.day === day),
        );
        const existing = curr.completions.find(
          (c) => c.itemId === itemId && c.day === day,
        );
        const ends =
          timerEndsAt === undefined
            ? existing?.timerEndsAt || undefined
            : timerEndsAt || undefined;
        if (next <= 0 && !ends) return { ...curr, completions: others };
        const c = existing
          ? { ...existing, count: Math.max(next, 0), timerEndsAt: ends }
          : {
              id: `optimistic-${itemId}-${day}`,
              itemId,
              day,
              count: Math.max(next, 0),
              timerEndsAt: ends,
            };
        return { ...curr, completions: [...others, c] };
      });
      return { previous, wasFetching, routineDone };
    },
    onSuccess: (data, _vars, context) => {
      // Monedas al instante: el servidor dice cuántas acreditó.
      if (data?.monedas) {
        showReward({ coins: data.monedas });
        void qc.invalidateQueries({ queryKey: COINS_KEY });
      }
      void qc.invalidateQueries({ queryKey: ["desafios"] });
      // Personaje cerca / desbloqueado (Parte 7): puntos del servidor antes y después.
      const prevPet = context?.previous?.pet;
      if (data?.puntos != null && prevPet?.puntos != null) {
        const before = prevPet.puntos;
        const after = data.puntos;
        setTimeout(() => void checkPetMilestone(before, after, prevPet.tipo ?? null), 1200);
      }
      // Cofres (spec Parte 8): si ganó uno, pantalla completa (tras el +XP);
      // si no, mini notificación con la barra de rutinas hacia el próximo.
      if (data?.cofres?.length) {
        const cofres = data.cofres;
        setTimeout(() => showChests(cofres.map((c) => ({ ...c, source: "rutinas" }))), 900);
        void qc.invalidateQueries({ queryKey: CHESTS_KEY });
      } else if (context?.routineDone) {
        // Las rutinas se acumulan en el servidor (routine_marks): si se desmarca y se
        // vuelve a completar, no suma. Solo se avisa si el avance hacia el próximo
        // cofre realmente cambió.
        const antes = qc.getQueryData<ChestsState>(CHESTS_KEY)?.rutinas.hechas;
        void qc.fetchQuery({ queryKey: CHESTS_KEY, queryFn: fetchChests, staleTime: 0 }).then(
          (s) => {
            if (antes !== undefined && s.rutinas.hechas === antes) return;
            showReward({ chest: s.rutinas });
          },
          () => undefined,
        );
      }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(SNAPSHOT_KEY, context.previous);
    },
    onSettled: (_data, _err, _vars, context) => {
      if (context?.wasFetching) void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      else scheduleSnapshotRefresh(qc);
    },
  });
  return (itemId, day, count, timerEndsAt, fromSteps) =>
    mutation.mutate({ itemId, day, count, timerEndsAt, fromSteps });
}
