import { create } from 'zustand';
import type { Completion, Item, Note } from '../domain/types';
import { repository, type DataSnapshot } from './repository';
import { todayKey } from '../domain/dates';

function newId(): string {
  // crypto.randomUUID está en todos los navegadores modernos.
  return crypto.randomUUID();
}

function nowISO(): string {
  return new Date().toISOString();
}

type ItemInput = Omit<Item, 'id' | 'createdAt'>;

interface State extends DataSnapshot {
  hydrated: boolean;
  hydrate: () => Promise<void>;

  // Items / rutinas
  addItem: (input: ItemInput) => Item;
  addItems: (inputs: ItemInput[]) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  archiveItem: (id: string) => void;
  reorderItems: (orderedIds: string[]) => void;

  // Completions
  toggleCompletion: (itemId: string, day?: string) => void;

  // Notas
  addNote: (body: string) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  togglePin: (id: string) => void;
}

// Persiste el snapshot actual sin bloquear la UI.
function persist(get: () => State) {
  const { items, completions, notes } = get();
  void repository.save({ items, completions, notes });
}

export const useStore = create<State>((set, get) => ({
  items: [],
  completions: [],
  notes: [],
  hydrated: false,

  hydrate: async () => {
    const snap = await repository.load();
    set({ ...snap, hydrated: true });
  },

  addItem: (input) => {
    const item: Item = { ...input, id: newId(), createdAt: nowISO() };
    set((s) => ({ items: [...s.items, item] }));
    persist(get);
    return item;
  },

  addItems: (inputs) => {
    const created = inputs.map((input) => ({
      ...input,
      id: newId(),
      createdAt: nowISO(),
    }));
    set((s) => ({ items: [...s.items, ...created] }));
    persist(get);
  },

  updateItem: (id, patch) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
    persist(get);
  },

  archiveItem: (id) => {
    set((s) => ({
      items: s.items.map((it) => (it.id === id ? { ...it, archived: true } : it)),
    }));
    persist(get);
  },

  reorderItems: (orderedIds) => {
    const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
    set((s) => ({
      items: s.items.map((it) =>
        orderMap.has(it.id) ? { ...it, order: orderMap.get(it.id)! } : it,
      ),
    }));
    persist(get);
  },

  toggleCompletion: (itemId, day = todayKey()) => {
    const existing = get().completions.find((c) => c.itemId === itemId && c.day === day);
    if (existing) {
      set((s) => ({ completions: s.completions.filter((c) => c.id !== existing.id) }));
    } else {
      const c: Completion = { id: newId(), itemId, day };
      set((s) => ({ completions: [...s.completions, c] }));
    }
    persist(get);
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
    persist(get);
    return note;
  },

  updateNote: (id, patch) => {
    set((s) => ({
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n,
      ),
    }));
    persist(get);
  },

  deleteNote: (id) => {
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
    persist(get);
  },

  togglePin: (id) => {
    set((s) => ({
      notes: s.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
    persist(get);
  },
}));
