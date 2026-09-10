import { useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot, Item } from "@recallyah/schemas";
import { SNAPSHOT_KEY } from "./api";
import { useSetCount } from "./useSetCount";
import { useCounterSheet } from "./counterSheet";
import { repDurationMinOf, timesPerDayOf } from "../../domain/lens";
import { completionCountOf } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";
import { playToggle } from "../../lib/sound";
import { tapHaptic, successHaptic } from "../../lib/haptics";
import { showPro } from "../config/pro";
import { celebrate } from "../celebration/confetti";

export function useCompleteCheck() {
  const setCount = useSetCount();
  const { open } = useCounterSheet();
  const qc = useQueryClient();

  return (item: Item, day: string = todayKey()) => {
    if (item.frozen) {
      showPro("frozen");
      return;
    }

    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    const target = timesPerDayOf(item);
    const cur = completionCountOf(item.id, day, snap?.completions ?? []);
    const timed = !!repDurationMinOf(item);

    // Con duración: el check no marca, abre el cronómetro (Iniciar → cuenta).
    if (timed) {
      tapHaptic();
      open(item);
      return;
    }

    if (target <= 1) {
      const done = cur >= 1;
      setCount(item.id, day, done ? 0 : 1, null);
      playToggle(!done);
      if (!done) {
        successHaptic();
        celebrate();
      } else {
        tapHaptic();
      }
      return;
    }

    const next = Math.min(cur + 1, target);
    if (next !== cur) setCount(item.id, day, next, null);
    playToggle(true);
    if (next === target && cur < target) {
      successHaptic();
      celebrate();
    } else {
      tapHaptic();
    }
    open(item);
  };
}
