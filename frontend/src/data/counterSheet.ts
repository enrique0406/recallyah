import { create } from 'zustand';
import type { Item } from '../domain/types';
import { todayKey } from '../domain/dates';

// Store mínimo para el medio-modal contador (veces/día). Lo abren Hábitos,
// Rutinas y Calendario tocando el botón contador; el sheet se monta UNA vez (en
// App). `day` permite registrar sobre un día concreto (el calendario lo usa para
// el día seleccionado); por defecto es hoy.
interface CounterSheetState {
  item: Item | null;
  day: string;
  open: (item: Item, day?: string) => void;
  close: () => void;
}

export const useCounterSheet = create<CounterSheetState>((set) => ({
  item: null,
  day: todayKey(),
  open: (item, day) => set({ item, day: day ?? todayKey() }),
  close: () => set({ item: null }),
}));
