import { create } from 'zustand';
import type { Completion, Gender, Item, Note } from '../domain/types';
import { type DataSnapshot } from './repository';
import { repository } from './repositoryInstance';
import { useTags } from './tagStore';
import { todayKey } from '../domain/dates';
import { toast } from '../shared/ui/toast';

function newId(): string {
  return crypto.randomUUID();
}

function nowISO(): string {
  return new Date().toISOString();
}

// Resincroniza con el server (debounced): trae la verdad del backend y revierte
// los cambios optimistas que NO llegaron a persistir. Evita el estado fantasma
// "guardado" que desaparecía al recargar.
let resyncTimer: number | null = null;
function scheduleResync(): void {
  if (resyncTimer != null) return;
  resyncTimer = window.setTimeout(() => {
    resyncTimer = null;
    void useStore.getState().hydrate().catch(() => undefined);
  }, 1000);
}

// Sincroniza una mutación optimista: ante fallo NO se pierde en silencio, avisa
// al usuario y reconcilia con el servidor.
function sync(p: Promise<unknown>): void {
  void p.catch((e) => {
    console.warn('[recallyah] sync falló:', e);
    toast.error('No se pudo guardar el cambio. Resincronizando…');
    scheduleResync();
  });
}

type ItemInput = Omit<Item, 'id' | 'createdAt'>;

// Los `tags` del snapshot viven en useTags (store aparte), no acá.
interface State extends Omit<DataSnapshot, 'tags'> {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  reset: () => void;

  addItem: (input: ItemInput) => Item;
  addItems: (inputs: ItemInput[]) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  archiveItem: (id: string) => void;
  reorderItems: (orderedIds: string[]) => void;
  setItemTags: (itemId: string, tagNames: string[]) => void;

  toggleCompletion: (itemId: string, day?: string) => void;

  addNote: (body: string) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  togglePin: (id: string) => void;

  hatchPet: (gender?: Gender) => void;
}

export const useStore = create<State>((set, get) => ({
  items: [],
  completions: [],
  notes: [],
  pet: { eclosionado: false, tipo: null, fase: 0, nacidoEl: null, puntos: 0 },
  appDays: [],
  hydrated: false,

  hydrate: async () => {
    const snap = await repository.load();
    const { tags, ...rest } = snap;
    set({ ...rest, hydrated: true });
    useTags.getState().hydrate(tags); // tags viven en su propio store

    // Día de conexión (racha de uso). Optimista local + sync server.
    const today = todayKey();
    if (!get().appDays.includes(today)) {
      set((s) => ({ appDays: [...s.appDays, today] }));
    }    repository
      .touchAppDay(today)
      .then((appDays) => {
        set({ appDays });      })
      .catch(() => undefined);
  },

  reset: () => {
    useTags.getState().clear(); // tags viven aparte: limpiarlos también
    set({
      items: [],
      completions: [],
      notes: [],
      pet: { eclosionado: false, tipo: null, fase: 0, nacidoEl: null, puntos: 0 },
      appDays: [],
      hydrated: false,
    });
  },

  addItem: (input) => {
    const item: Item = { ...input, id: newId(), createdAt: nowISO() };
    set((s) => ({ items: [...s.items, item] }));    const tagNames = item.tags ?? [];
    if (tagNames.length) {
      const tagIds = tagNames
        .map((n) => useTags.getState().find(n)?.id)
        .filter((id): id is string => !!id);
      // Crear el item y, SOLO cuando ya existe en el server, setear sus tags.
      // Evita la carrera POST /items vs PUT /items/:id/tags (que daría 404).
      sync(repository.createItem(item).then(() => repository.setItemTags(item.id, tagIds)));
    } else {
      sync(repository.createItem(item));
    }
    return item;
  },

  addItems: (inputs) => {
    const created = inputs.map((input) => ({
      ...input,
      id: newId(),
      createdAt: nowISO(),
    }));
    set((s) => ({ items: [...s.items, ...created] }));    sync(repository.createItems(created));
  },

  updateItem: (id, patch) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));    sync(repository.updateItem(id, patch));
  },

  archiveItem: (id) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === id ? { ...it, archived: true } : it)),
    }));    sync(repository.archiveItem(id));
  },

  reorderItems: (orderedIds) => {
    const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
    set((s) => ({
      items: s.items.map((it) =>
        orderMap.has(it.id) ? { ...it, order: orderMap.get(it.id)! } : it,
      ),
    }));    sync(repository.reorderItems(orderedIds));
  },

  // Reemplaza los tags de un item. Recibe NOMBRES (UI-friendly); resuelve a
  // tagIds vía useTags para la relación item_tags del backend.
  setItemTags: (itemId, tagNames) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === itemId ? { ...it, tags: tagNames } : it)),
    }));    const tagIds = tagNames
      .map((n) => useTags.getState().find(n)?.id)
      .filter((id): id is string => !!id);
    sync(repository.setItemTags(itemId, tagIds));
  },

  toggleCompletion: (itemId, day = todayKey()) => {
    const existing = get().completions.find((c) => c.itemId === itemId && c.day === day);
    if (existing) {
      set((s) => ({ completions: s.completions.filter((c) => c.id !== existing.id) }));
    } else {
      const c: Completion = { id: newId(), itemId, day };
      set((s) => ({ completions: [...s.completions, c] }));
    }    sync(repository.toggleCompletion(itemId, day));
  },

  addNote: (body) => {
    const ts = nowISO();
    const note: Note = {
      id: newId(),
      body,
      pinned: false,
      createdAt: ts,
      updatedAt: ts,
    };
    set((s) => ({ notes: [note, ...s.notes] }));    sync(repository.createNote(note));
    return note;
  },

  updateNote: (id, patch) => {
    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n,
      ),
    }));    sync(repository.updateNote(id, patch));
  },

  deleteNote: (id) => {
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));    sync(repository.deleteNote(id));
  },

  togglePin: (id) => {
    set((s) => ({
      notes: s.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));    sync(repository.togglePin(id));
  },

  // Eclosión server-authoritative: el backend decide el tipo (latch idempotente).
  hatchPet: (gender) => {
    if (get().pet.eclosionado) return;
    repository
      .hatchPet(gender)
      .then((pet) => {
        set({ pet });      })
      .catch((e) => console.warn('[recallyah] hatch falló:', e));
  },
}));
