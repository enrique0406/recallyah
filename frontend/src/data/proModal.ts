import { create } from 'zustand';

// Estado del modal de Pro, montado UNA sola vez en App (ProModalHost). Cualquier
// parte de la app abre el upsell con show(): el chip "Pro", el botón de Ajustes,
// el tope de eventos al crear (store.addItem) o el límite de palabras de la IA.
// Así un único modal sirve de upsell desde cualquier lado.
interface ProModalState {
  open: boolean;
  show: () => void;
  hide: () => void;
}

export const useProModal = create<ProModalState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
