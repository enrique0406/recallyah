import { create } from 'zustand';
import type { Completion, Gender, Item, Note } from '../domain/types';
import {
  type DataSnapshot,
  type Repository,
  localCache,
} from './repository';
import { ApiRepository } from './apiRepository';
import { todayKey } from '../domain/dates';

// Fuente de verdad: backend (vía ApiRepository); localCache = fallback offline.
const repository: Repository = new ApiRepository(localCache);

function newId(): string {
  return crypto.randomUUID();
}

function nowISO(): string {
  return new Date().toISOString();
}

// Reporta fallos de sincronización sin romper la UI (el estado optimista queda).
function sync(p: Promise<unknown>): void {
  void p.catch((e) => console.warn('[recallyah] sync falló:', e));
}

type ItemInput = Omit<Item, 'id' | 'createdAt'>;

interface State extends DataSnapshot {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  reset: () => void;

  addItem: (input: ItemInput) => Item;
  addItems: (inputs: ItemInput[]) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  archiveItem: (id: string) => void;
  reorderItems: (orderedIds: string[]) => void;

  toggleCompletion: (itemId: string, day?: string) => void;

  addNote: (body: string) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  togglePin: (id: string) => void;

  hatchPet: (gender?: Gender) => void;
}

// Escribe el snapshot actual en la cache local (offline).
function cacheNow(get: () => State): void {
  const { items, completions, notes, pet, appDays } = get();
  localCache.save({ items, completions, notes, pet, appDays });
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
    set({ ...snap, hydrated: true });

    // Día de conexión (racha de uso). Optimista local + sync server.
    const today = todayKey();
    if (!get().appDays.includes(today)) {
      set((s) => ({ appDays: [...s.appDays, today] }));
    }
    cacheNow(get);
    repository
      .touchAppDay(today)
      .then((appDays) => {
        set({ appDays });
        cacheNow(get);
      })
      .catch(() => undefined);
  },

  reset: () => {
    localCache.clear();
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
    set((s) => ({ items: [...s.items, item] }));
    cacheNow(get);
    sync(repository.createItem(item));
    return item;
  },

  addItems: (inputs) => {
    const created = inputs.map((input) => ({
      ...input,
      id: newId(),
      createdAt: nowISO(),
    }));
    set((s) => ({ items: [...s.items, ...created] }));
    cacheNow(get);
    sync(repository.createItems(created));
  },

  updateItem: (id, patch) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
    cacheNow(get);
    sync(repository.updateItem(id, patch));
  },

  archiveItem: (id) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === id ? { ...it, archived: true } : it)),
    }));
    cacheNow(get);
    sync(repository.archiveItem(id));
  },

  reorderItems: (orderedIds) => {
    const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
    set((s) => ({
      items: s.items.map((it) =>
        orderMap.has(it.id) ? { ...it, order: orderMap.get(it.id)! } : it,
      ),
    }));
    cacheNow(get);
    sync(repository.reorderItems(orderedIds));
  },

  toggleCompletion: (itemId, day = todayKey()) => {
    const existing = get().completions.find((c) => c.itemId === itemId && c.day === day);
    if (existing) {
      set((s) => ({ completions: s.completions.filter((c) => c.id !== existing.id) }));
    } else {
      const c: Completion = { id: newId(), itemId, day };
      set((s) => ({ completions: [...s.completions, c] }));
    }
    cacheNow(get);
    sync(repository.toggleCompletion(itemId, day));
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
    set((s) => ({ notes: [note, ...s.notes] }));
    cacheNow(get);
    sync(repository.createNote(note));
    return note;
  },

  updateNote: (id, patch) => {
    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n,
      ),
    }));
    cacheNow(get);
    sync(repository.updateNote(id, patch));
  },

  deleteNote: (id) => {
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
    cacheNow(get);
    sync(repository.deleteNote(id));
  },

  togglePin: (id) => {
    set((s) => ({
      notes: s.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
    cacheNow(get);
    sync(repository.togglePin(id));
  },

  // Eclosión server-authoritative: el backend decide el tipo (latch idempotente).
  hatchPet: (gender) => {
    if (get().pet.eclosionado) return;
    repository
      .hatchPet(gender)
      .then((pet) => {
        set({ pet });
        cacheNow(get);
      })
      .catch((e) => console.warn('[recallyah] hatch falló:', e));
  },
}));
