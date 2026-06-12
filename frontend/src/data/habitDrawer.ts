import { create } from 'zustand';

// Store del panel lateral (drawer) de detalle de hábito. Lo abre la lista de
// hábitos al tocar uno; el drawer se monta UNA vez (en App).
interface HabitDrawerState {
  id: string | null;
  open: (id: string) => void;
  close: () => void;
}

export const useHabitDrawer = create<HabitDrawerState>((set) => ({
  id: null,
  open: (id) => set({ id }),
  close: () => set({ id: null }),
}));
