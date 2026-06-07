import { create } from 'zustand';
import type { Completion, Gender, Item, Note } from '../domain/types';
import { repository, type DataSnapshot } from './repository';
import { todayKey } from '../domain/dates';
import { pickGeckoType } from '../domain/pet';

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

  // Mascota (gecko de racha)
  hatchPet: (gender?: Gender) => void;
}

// Persiste el snapshot actual sin bloquear la UI.
function persist(get: () => State) {
  const { items, completions, notes, pet, appDays } = get();
  void repository.save({ items, completions, notes, pet, appDays });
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
    // Registrar el día de conexión de hoy (racha de uso de la app).
    const today = todayKey();
    const appDays = snap.appDays.includes(today)
      ? snap.appDays
      : [...snap.appDays, today];
    set({ ...snap, appDays, hydrated: true });
    if (appDays !== snap.appDays) persist(get);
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

  // Eclosiona el huevo: asigna tipo (con sesgo por género) y nace en fase 1.
  // Idempotente: si ya eclosionó, no hace nada (el tipo no cambia nunca).
  hatchPet: (gender) => {
    if (get().pet.eclosionado) return;
    const tipo = pickGeckoType(gender);
    set((s) => ({
      pet: { ...s.pet, eclosionado: true, tipo, fase: 1, nacidoEl: nowISO() },
    }));
    persist(get);
  },
}));
