import { useStore } from '@/data/store';
import { useCounterSheet } from '@/data/counterSheet';
import { completionCountOf } from '@/domain/metrics';
import { timesPerDayOf } from '@/domain/lens';
import { todayKey } from '@/domain/dates';
import { playToggle } from '@/data/sound';
import { tapHaptic } from '@/data/haptics';
import type { Item } from '@/domain/types';

// Tocar el check de cualquier evento (rutina o hábito): registra UNA vez (capado
// al objetivo), suena (dopamina) + háptica, y abre el medio-modal de completado
// donde el usuario puede seguir sumando si se repite varias veces al día. Tanto
// el tap del check como el swipe a la derecha abren el medio-modal.
export function useCompleteCheck() {
  const setCount = useStore((s) => s.setCompletionCount);
  const open = useCounterSheet((s) => s.open);

  return (item: Item, day: string = todayKey()) => {
    const target = timesPerDayOf(item);
    const cur = completionCountOf(item.id, day, useStore.getState().completions);
    const next = Math.min(cur + 1, target);
    if (next !== cur) setCount(item.id, next, day);
    playToggle(true);
    tapHaptic();
    open(item, day);
  };
}
