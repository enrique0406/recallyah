import { create } from 'zustand';
import { BASE_COLORS, TAG_PALETTE, toTagColor, type TagColor } from '../domain/tags';
import type { Tag } from '../domain/types';
import { repository } from './repositoryInstance';
import { notifyError } from '../shared/ui/toast';
import { FREE_LIMITS, isPro } from '../shared/pro';
import { newUuid } from './uuid';

// FUENTE DE VERDAD de las etiquetas (PLAN GRATIS) = el SERVER. Este store
// hidrata desde el snapshot /api/data y sincroniza con patrón optimista (igual
// que items/completions): actualiza el estado primero y luego sincroniza; si el
// sync falla, console.warn SIN revertir (mismo comportamiento que items).
//
// Tope de Pro. Espeja MAX_TAGS_PRO del backend, que es quien manda.
//
// ⚠️ ANTES ERA `TAG_PALETTE.length`, y eso era una BOMBA: al agregar colores
// comprables la paleta crece, y con ella crecía el cupo de Pro sin que nadie lo
// decidiera — o sea, comprar colores con geckcoin regalaba el beneficio que Pro
// cobra con plata. Ahora es un literal, igual que en el backend
// (`tag.entity.ts`), y la paleta puede crecer sin mover el cupo.
//
// La regla del producto: Pro define CUÁNTAS etiquetas; las monedas, CÓMO SE VEN.
export const MAX_TAGS_PRO = 12;
export const maxTags = (): number => (isPro() ? MAX_TAGS_PRO : FREE_LIMITS.tags);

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

// Operaciones de tags EN VUELO. addItem/setItemTags esperan a que terminen
// (whenSettled) ANTES de enlazar item_tags: si el POST /tags del tag recién
// creado todavía no aterrizó, el server descartaría el link en silencio (la
// carrera create→link). Ver store.ts.
const inflight = new Set<Promise<unknown>>();

// Sincroniza una mutación optimista de tags. Ante fallo: avisa y REVIERTE el
// cambio optimista, para no dejar un tag "fantasma" que el server no tiene (lo
// que provocaría links item_tags descartados en silencio en el siguiente save).
function track(p: Promise<unknown>, revert: () => void): void {
  const pr = p
    .catch((e) => {
      console.warn('[recallyah] sync tags falló:', e);
      notifyError('No se pudo guardar la etiqueta.');
      revert();
    })
    .finally(() => inflight.delete(pr));
  inflight.add(pr);
}

interface TagsState {
  tags: Tag[];
  // Hidratación: la llama useStore.hydrate con snapshot.tags (no localStorage).
  hydrate: (tags: Tag[]) => void;
  clear: () => void;

  // --- mutaciones (optimista + sync). Devuelven codes para la UI. ---
  createTag: (name: string, preferColor?: string) => AddResult;
  updateTagColor: (name: string, color: string) => SetColorResult;
  // Equipa/des-equipa el skin de una etiqueta (null = sin skin). Optimista.
  updateTagSkin: (name: string, skinId: string | null) => void;
  deleteTag: (name: string) => void;

  // --- selectores (puros sobre el estado actual) ---
  find: (name: string) => Tag | undefined;
  has: (name: string) => boolean;
  isFull: () => boolean;
  colorOf: (name: string) => TagColor;
  usedColors: () => Set<string>;
  firstFreeColor: () => string | null;

  // Resuelve cuando TODAS las creaciones/ediciones de tags en vuelo terminaron.
  // La usa el store de items para enlazar item_tags sin perder el link.
  whenSettled: () => Promise<void>;
}

export const useTags = create<TagsState>((set, get) => ({
  tags: [],

  hydrate: (tags) => set({ tags }),
  clear: () => set({ tags: [] }),

  createTag: (name, preferColor) => {
    const norm = normalizeTagName(name);
    if (!norm) return { ok: false, reason: 'empty' };
    const { tags, has, firstFreeColor, usedColors } = get();
    if (has(norm)) return { ok: false, reason: 'exists' };
    if (tags.length >= maxTags()) return { ok: false, reason: 'cap' };
    // Color elegido si está libre; si no, el primer color libre de la paleta.
    const used = usedColors();
    const color = preferColor && !used.has(preferColor) ? preferColor : firstFreeColor();
    if (!color) return { ok: false, reason: 'cap' };

    const tag: Tag = { id: newUuid(), name: norm, color };
    const next = [...tags, tag];
    set({ tags: next }); // optimista
    // Si la creación falla, revertimos: el tag NO existe en el server, así no
    // queda fantasma (que daría un item_tags descartado en silencio).
    track(repository.createTag(tag), () =>
      set({ tags: get().tags.filter((t) => t.id !== tag.id) }),
    );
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

    const prevColor = tag.color;
    const next = tags.map((t) => (t.name === norm ? { ...t, color } : t));
    set({ tags: next });
    track(repository.updateTagColor(tag.id, color), () =>
      set({ tags: get().tags.map((t) => (t.id === tag.id ? { ...t, color: prevColor } : t)) }),
    );
    return { ok: true };
  },

  updateTagSkin: (name, skinId) => {
    const norm = normalizeTagName(name);
    const { tags } = get();
    const tag = tags.find((t) => t.name === norm);
    if (!tag) return;
    const prevSkin = tag.skinId ?? null;
    if (prevSkin === skinId) return; // no-op: ya está equipado (o ya sin skin)
    const next = tags.map((t) => (t.name === norm ? { ...t, skinId } : t));
    set({ tags: next }); // optimista
    track(repository.updateTagSkin(tag.id, skinId), () =>
      set({ tags: get().tags.map((t) => (t.id === tag.id ? { ...t, skinId: prevSkin } : t)) }),
    );
  },

  deleteTag: (name) => {
    const norm = normalizeTagName(name);
    const tag = get().tags.find((t) => t.name === norm);
    if (!tag) return;
    const next = get().tags.filter((t) => t.name !== norm);
    set({ tags: next }); // optimista
    // El backend hace el cascade en item_tags (lo quita de todos los eventos).
    // Si falla, revertimos (el tag sigue existiendo en el server).
    track(repository.deleteTag(tag.id), () => set({ tags: [...get().tags, tag] }));
  },

  find: (name) => {
    const norm = normalizeTagName(name);
    return get().tags.find((t) => t.name === norm);
  },
  has: (name) => get().tags.some((t) => t.name === normalizeTagName(name)),
  isFull: () => get().tags.length >= maxTags(),
  colorOf: (name) => {
    const t = get().find(name);
    // Fallback suave para nombres huérfanos (no debería pasar): primer color.
    return toTagColor(t ? t.color : TAG_PALETTE[0].value);
  },
  usedColors: () => new Set(get().tags.map((t) => t.color)),
  firstFreeColor: () => {
    const used = get().usedColors();
    // SOLO colores base: un tag creado sin elegir color no puede aterrizar en uno
    // de paquete que el usuario no compró (el backend lo rechazaría con
    // 'color-locked'). Los pagos se eligen a mano en el picker.
    return BASE_COLORS.find((c) => !used.has(c.value))?.value ?? null;
  },
  whenSettled: () => Promise.allSettled([...inflight]).then(() => undefined),
}));
