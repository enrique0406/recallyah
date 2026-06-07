import { create } from 'zustand';
import { type TagColor, resolveTagColor } from '../domain/tags';

// Mapa GLOBAL nombre-de-tag -> color (hex). Persistido aparte de los datos
// para que el color de un #tag sea el mismo en toda la app y entre sesiones.

const KEY = 'recallyah:tag-colors';

interface TagColorsState {
  colors: Record<string, string>; // nombre (minúsculas) -> hex
  init: () => void;
  setColor: (tag: string, value: string) => void;
  colorOf: (tag: string) => TagColor; // para contextos no-React
}

function persist(colors: Record<string, string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(colors));
  } catch {
    /* ignore */
  }
}

export const useTagColors = create<TagColorsState>((set, get) => ({
  colors: {},
  init: () => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) set({ colors: JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  },
  setColor: (tag, value) => {
    const key = tag.trim().toLowerCase();
    if (!key) return;
    const colors = { ...get().colors, [key]: value };
    set({ colors });
    persist(colors);
  },
  colorOf: (tag) => resolveTagColor(get().colors, tag),
}));
