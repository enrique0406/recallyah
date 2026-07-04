import { create } from 'zustand';
import type { Completion, Gender, Item, Note } from '../domain/types';
import { type DataSnapshot } from './repository';
import { repository } from './repositoryInstance';
import { useTags } from './tagStore';
import { todayKey } from '../domain/dates';
import { timesPerDayOf } from '../domain/lens';
import { notifyError } from '../shared/ui/toast';
import { newUuid } from './uuid';
import { FREE_LIMITS, isPro } from '../shared/pro';
import { useProModal } from './proModal';

// Cupo del plan gratis: máximo de items (rutinas/hábitos) ACTIVOS combinados. El
// server lo vuelve a validar (es la autoridad); acá se chequea antes del alta
// optimista para no "parpadear" un item que el backend rechazaría.
export const FREE_ITEM_LIMIT = FREE_LIMITS.events;

function newId(): string {
  return newUuid();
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
    notifyError('No se pudo guardar el cambio. Resincronizando…');
    scheduleResync();
  });
}

type ItemInput = Omit<Item, 'id' | 'createdAt'>;

// Los `tags` del snapshot viven en useTags (store aparte), no acá.
interface State extends Omit<DataSnapshot, 'tags'> {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  reset: () => void;

  addItem: (input: ItemInput) => Item | null;
  updateItem: (id: string, patch: Partial<Item>) => void;
  archiveItem: (id: string) => void;
  reorderItems: (orderedIds: string[]) => void;
  setItemTags: (itemId: string, tagNames: string[]) => void;

  toggleCompletion: (itemId: string, day?: string) => void;
  setCompletionCount: (itemId: string, count: number, day?: string) => void;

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
    // Cupo del plan gratis: bloquea el alta si ya hay 15 eventos activos (a menos
    // que sea Pro). Avisa y abre el modal de Pro como camino de upgrade.
    if (!input.archived && !isPro()) {
      const active = get().items.filter((it) => !it.archived).length;
      if (active >= FREE_ITEM_LIMIT) {
        notifyError(
          `Llegaste al límite del plan gratis (${FREE_ITEM_LIMIT} eventos). Archivá alguno o pasá a Pro.`,
        );
        useProModal.getState().show();
        return null;
      }
    }
    const item: Item = { ...input, id: newId(), createdAt: nowISO() };
    set((s) => ({ items: [...s.items, item] }));
    const tagNames = item.tags ?? [];
    if (tagNames.length) {
      // Enlaza item_tags SOLO cuando (a) el item existe en el server (evita la
      // carrera POST /items vs PUT /items/:id/tags) y (b) las creaciones de tags
      // en vuelo terminaron (whenSettled): si el tag recién creado aún no
      // aterrizó, el server descartaría el link en silencio. Los ids se
      // re-resuelven en ese momento, así un tag cuya creación falló (y se
      // revirtió) simplemente no se enlaza, en vez de perderse calladamente.
      sync(
        Promise.all([repository.createItem(item), useTags.getState().whenSettled()]).then(() => {
          const tagIds = tagNames
            .map((n) => useTags.getState().find(n)?.id)
            .filter((id): id is string => !!id);
          return tagIds.length ? repository.setItemTags(item.id, tagIds) : undefined;
        }),
      );
    } else {
      sync(repository.createItem(item));
    }
    return item;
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
    }));
    // Igual que addItem: espera las creaciones de tags en vuelo y re-resuelve
    // ids al enlazar, para no perder links por la carrera create→link.
    sync(
      useTags
        .getState()
        .whenSettled()
        .then(() => {
          const tagIds = tagNames
            .map((n) => useTags.getState().find(n)?.id)
            .filter((id): id is string => !!id);
          return repository.setItemTags(itemId, tagIds);
        }),
    );
  },

  // Marca/desmarca COMPLETO: si ya hay algo, lo borra; si no, lo deja en N/N
  // (objetivo del hábito; rutinas y hábitos normales = 1). El ajuste fino por
  // veces lo hace setCompletionCount (medio-modal con + / −).
  toggleCompletion: (itemId, day = todayKey()) => {
    const item = get().items.find((i) => i.id === itemId);
    const target = item ? timesPerDayOf(item) : 1;
    const existing = get().completions.find((c) => c.itemId === itemId && c.day === day);
    get().setCompletionCount(itemId, existing ? 0 : target, day);
  },

  // Fija las veces hechas ese día (0 = borra). Optimista local + sync server.
  setCompletionCount: (itemId, count, day = todayKey()) => {
    const next = Math.max(0, Math.round(count));
    set((s) => {
      const others = s.completions.filter((c) => !(c.itemId === itemId && c.day === day));
      if (next <= 0) return { completions: others };
      const existing = s.completions.find((c) => c.itemId === itemId && c.day === day);
      const c: Completion = existing
        ? { ...existing, count: next }
        : { id: newId(), itemId, day, count: next };
      return { completions: [...others, c] };
    });
    sync(repository.setCompletionCount(itemId, day, next));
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
