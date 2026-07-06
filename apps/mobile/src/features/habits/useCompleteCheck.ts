import { useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot, Item } from "@recallyah/schemas";
import { SNAPSHOT_KEY } from "./api";
import { useSetCount } from "./useSetCount";
import { useCounterSheet } from "./counterSheet";
import { timesPerDayOf } from "../../domain/lens";
import { completionCountOf } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";
import { playToggle } from "../../lib/sound";
import { tapHaptic } from "../../lib/haptics";

// Tocar el check de un evento (rutina o hábito): registra UNA vez (capado al
// objetivo) + háptica, y abre el medio-modal donde se puede seguir sumando si el
// hábito es de varias veces/día. Espeja useCompleteCheck del web (sin el sonido,
// que llega con el rebuild nativo). Tanto el tap del check como el swipe lo usan.
export function useCompleteCheck() {
  const setCount = useSetCount();
  const { open } = useCounterSheet();
  const qc = useQueryClient();

  return (item: Item, day: string = todayKey()) => {
    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    const target = timesPerDayOf(item);
    const cur = completionCountOf(item.id, day, snap?.completions ?? []);
    const next = Math.min(cur + 1, target);
    if (next !== cur) setCount(item.id, day, next);
    playToggle(true);
    tapHaptic();
    open(item);
  };
}
