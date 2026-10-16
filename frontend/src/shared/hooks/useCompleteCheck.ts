import { useStore } from '@/data/store';
import { useCounterSheet } from '@/data/counterSheet';
import { completionCountOf } from '@/domain/metrics';
import { repDurationMinOf, timesPerDayOf } from '@/domain/lens';
import { useProModal } from '@/data/proModal';
import { todayKey } from '@/domain/dates';
import { playToggle } from '@/data/sound';
import { tapHaptic } from '@/data/haptics';
import type { Item } from '@/domain/types';
import { celebrate } from '@/features/celebration/confetti';

// Tocar el check de cualquier evento (rutina o hábito): registra UNA vez (capado
// al objetivo), suena (dopamina) + háptica, y abre el medio-modal de completado
// donde el usuario puede seguir sumando si se repite varias veces al día. Tanto
// el tap del check como el swipe a la derecha abren el medio-modal.
export function useCompleteCheck() {
  const setCount = useStore((s) => s.setCompletionCount);
  const open = useCounterSheet((s) => s.open);

  // Igual que la app: si se hace UNA vez al día, el check marca/desmarca directo
  // (sin medio-modal) y completar lanza confeti. Si son varias, suma una y abre
  // el medio-modal; el confeti sale al llegar al objetivo.
  return (item: Item, day: string = todayKey()) => {
    // Igual que la app: congelado → Pro; con cronómetro → abre el contador.
    if (item.frozen) {
      useProModal.getState().show();
      return;
    }
    if (repDurationMinOf(item)) {
      tapHaptic();
      open(item, day);
      return;
    }
    const target = timesPerDayOf(item);
    const cur = completionCountOf(item.id, day, useStore.getState().completions);

    if (target <= 1) {
      const done = cur >= 1;
      setCount(item.id, done ? 0 : 1, day);
      playToggle(!done);
      tapHaptic();
      if (!done) celebrate();
      return;
    }

    const next = Math.min(cur + 1, target);
    if (next !== cur) setCount(item.id, next, day);
    playToggle(true);
    tapHaptic();
    if (next === target && cur < target) celebrate();
    open(item, day);
  };
}
