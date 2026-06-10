import { create } from 'zustand';
import { TAG_PALETTE, toTagColor, type TagColor } from '../domain/tags';
import type { Tag } from '../domain/types';
import { repository } from './repositoryInstance';
import { toast } from '../shared/ui/toast';

// FUENTE DE VERDAD de las etiquetas (PLAN GRATIS) = el SERVER. Este store
// hidrata desde el snapshot /api/data y sincroniza con patrón optimista (igual
// que items/completions): actualiza el estado primero y luego sincroniza; si el
// sync falla, console.warn SIN revertir (mismo comportamiento que items).
//
// El color PERTENECE al tag y es ÚNICO entre tags. Tope = tamaño de la paleta.
export const MAX_TAGS = TAG_PALETTE.length; // 5

// Normaliza lo que la persona escribe en el campo (#Gym → "gym").
export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase();
}

// Resultados con CODE tipado (mismo vocabulario que el backend) para que la UI
// muestre el mensaje correcto. La validación es local: el cliente tiene todo el
// set hidratado, así decide igual que el server (cap/unicidad).
export type AddResult =
  | { ok: true; tag: Tag }
  | { ok: false; reason: 'empty' | 'exists' | 'cap' };
export type SetColorResult = { ok: true } | { ok: false; reason: 'color-taken' };

// Sincroniza sin romper la UI; ante fallo avisa (mismo patrón que store.ts).
function sync(p: Promise<unknown>): void {
  void p.catch((e) => {
    console.warn('[recallyah] sync tags falló:', e);
    toast.error('No se pudo guardar la etiqueta.');
  });
}

interface TagsState {
  tags: Tag[];
  // Hidratación: la llama useStore.hydrate con snapshot.tags (no localStorage).
  hydrate: (tags: Tag[]) => void;
  clear: () => void;

  // --- mutaciones (optimista + sync). Devuelven codes para la UI. ---
  createTag: (name: string) => AddResult;
  updateTagColor: (name: string, color: string) => SetColorResult;
  deleteTag: (name: string) => void;

  // --- selectores (puros sobre el estado actual) ---
  find: (name: string) => Tag | undefined;
  has: (name: string) => boolean;
  isFull: () => boolean;
  colorOf: (name: string) => TagColor;
  usedColors: () => Set<string>;
  firstFreeColor: () => string | null;
}

export const useTags = create<TagsState>((set, get) => ({
  tags: [],

  hydrate: (tags) => set({ tags }),
  clear: () => set({ tags: [] }),

  createTag: (name) => {
    const norm = normalizeTagName(name);
    if (!norm) return { ok: false, reason: 'empty' };
    const { tags, has, firstFreeColor } = get();
    if (has(norm)) return { ok: false, reason: 'exists' };
    if (tags.length >= MAX_TAGS) return { ok: false, reason: 'cap' };
    const color = firstFreeColor();
    if (!color) return { ok: false, reason: 'cap' };

    const tag: Tag = { id: crypto.randomUUID(), name: norm, color };
    const next = [...tags, tag];
    set({ tags: next }); // optimista
    sync(repository.createTag(tag)); // sync (fire-and-forget, como items)
    return { ok: true, tag };
  },

  updateTagColor: (name, color) => {
    const norm = normalizeTagName(name);
    const { tags } = get();
    // Unicidad: el color no puede estar tomado por OTRO tag.
    if (tags.some((t) => t.name !== norm && t.color === color)) {
      return { ok: false, reason: 'color-taken' };
    }
    const tag = tags.find((t) => t.name === norm);
    if (!tag) return { ok: true }; // no existe → no-op (no debería pasar)

    const next = tags.map((t) => (t.name === norm ? { ...t, color } : t));
    set({ tags: next });
    sync(repository.updateTagColor(tag.id, color));
    return { ok: true };
  },

  deleteTag: (name) => {
    const norm = normalizeTagName(name);
    const tag = get().tags.find((t) => t.name === norm);
    if (!tag) return;
    const next = get().tags.filter((t) => t.name !== norm);
    set({ tags: next }); // optimista
    // El backend hace el cascade en item_tags (lo quita de todos los eventos).
    sync(repository.deleteTag(tag.id));
  },

  find: (name) => {
    const norm = normalizeTagName(name);
    return get().tags.find((t) => t.name === norm);
  },
  has: (name) => get().tags.some((t) => t.name === normalizeTagName(name)),
  isFull: () => get().tags.length >= MAX_TAGS,
  colorOf: (name) => {
    const t = get().find(name);
    // Fallback suave para nombres huérfanos (no debería pasar): primer color.
    return toTagColor(t ? t.color : TAG_PALETTE[0].value);
  },
  usedColors: () => new Set(get().tags.map((t) => t.color)),
  firstFreeColor: () => {
    const used = get().usedColors();
    return TAG_PALETTE.find((c) => !used.has(c.value))?.value ?? null;
  },
}));
