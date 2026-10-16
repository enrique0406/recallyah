import { create } from 'zustand';
import { itemKind, type Completion, type Gender, type Item, type ItemKind, type Note, type RoutineStep, type StepCompletion, type StepFields } from '../domain/types';
import { type DataSnapshot } from './repository';
import { repository } from './repositoryInstance';
import { useTags } from './tagStore';
import { todayKey } from '../domain/dates';
import { timesPerDayOf } from '../domain/lens';
import { notifyError } from '../shared/ui/toast';
import { newUuid } from './uuid';
import { FREE_LIMITS, isPro } from '../shared/pro';
import { useProModal } from './proModal';
import i18n from '../i18n/appI18n';

// Cupo del plan gratis POR TIPO (2 rutinas · 5 hábitos · 3 eventos activos). El
// server lo vuelve a validar (es la autoridad); acá se chequea antes del alta
// optimista para no "parpadear" un item que el backend rechazaría.
export const FREE_KIND_LIMIT: Record<ItemKind, number> = {
  routine: FREE_LIMITS.routines,
  habit: FREE_LIMITS.habits,
  event: FREE_LIMITS.events,
};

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
    notifyError(i18n.t('general.sincronizando'));
    scheduleResync();
  });
}

type ItemInput = Omit<Item, 'id' | 'createdAt'>;

// Las series de un mismo mini hábito se mandan EN ORDEN (una cadena por paso):
// tocar 1, 2 y 3 rápido dispara tres PUT, y si llegaran desordenados el server
// podría quedarse con el 1. Encadenadas, el último toque es el que queda.
const stepQueue = new Map<string, Promise<unknown>>();
function enqueueStep(id: string, run: () => Promise<unknown>): Promise<unknown> {
  const next = (stepQueue.get(id) ?? Promise.resolve()).catch(() => undefined).then(run);
  stepQueue.set(id, next);
  return next;
}

// Los `tags` del snapshot viven en useTags (store aparte), no acá.
interface State extends Omit<DataSnapshot, 'tags' | 'steps' | 'stepCompletions'> {
  steps: RoutineStep[];
  stepCompletions: StepCompletion[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  reset: () => void;

  addItem: (input: ItemInput) => Item | null;
  updateItem: (id: string, patch: Partial<Item>) => void;
  archiveItem: (id: string) => void;
  deleteItem: (id: string) => void;
  restoreItem: (id: string) => void;
  reorderItems: (orderedIds: string[]) => void;
  setItemTags: (itemId: string, tagNames: string[]) => void;

  toggleCompletion: (itemId: string, day?: string) => void;
  setCompletionCount: (itemId: string, count: number, day?: string, timerEndsAt?: string | null) => void;
  // Borra una etiqueta; con withItems borra también sus eventos (igual que la app).
  deleteTagWithItems: (name: string) => void;

  addNote: (body: string) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  togglePin: (id: string) => void;

  hatchPet: (gender?: Gender) => void;

  // Mini hábitos de las rutinas (steps/stepCompletions vienen del snapshot).
  addStep: (itemId: string, fields: StepFields & { text: string }) => RoutineStep | null;
  updateStep: (id: string, patch: StepFields) => void;
  deleteStep: (id: string) => void;
  setStepCount: (id: string, count: number, day?: string) => void;
}

export const useStore = create<State>((set, get) => ({
  items: [],
  completions: [],
  notes: [],
  pet: { eclosionado: false, tipo: null, fase: 0, nacidoEl: null, puntos: 0 },
  appDays: [],
  steps: [],
  stepCompletions: [],
  hydrated: false,

  hydrate: async () => {
    const snap = await repository.load();
    const { tags, ...rest } = snap;
    set({ ...rest, steps: rest.steps ?? [], stepCompletions: rest.stepCompletions ?? [], hydrated: true });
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
      steps: [],
      stepCompletions: [],
      hydrated: false,
    });
  },

  addItem: (input) => {
    // Cupo del plan gratis POR TIPO: bloquea el alta si ya está lleno el de ese tipo
    // (a menos que sea Pro). Avisa y abre el modal de Pro como camino de upgrade.
    if (!input.archived && !isPro()) {
      const kind = itemKind(input);
      const active = get().items.filter((it) => !it.archived && itemKind(it) === kind).length;
      if (active >= FREE_KIND_LIMIT[kind]) {
        notifyError(
          i18n.t(`rutina.limites.${kind}`, { count: FREE_KIND_LIMIT[kind] }),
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
  setCompletionCount: (itemId, count, day = todayKey(), timerEndsAt) => {
    const next = Math.max(0, Math.round(count));
    set((s) => {
      const others = s.completions.filter((c) => !(c.itemId === itemId && c.day === day));
      const existing = s.completions.find((c) => c.itemId === itemId && c.day === day);
      // Cronómetro: undefined = se mantiene el que había; null = se cancela.
      const ends = timerEndsAt === undefined ? existing?.timerEndsAt : timerEndsAt || undefined;
      if (next <= 0 && !ends) return { completions: others };
      const c: Completion = existing
        ? { ...existing, count: next, timerEndsAt: ends }
        : { id: newId(), itemId, day, count: next, timerEndsAt: ends };
      return { completions: [...others, c] };
    });
    sync(repository.setCompletionCount(itemId, day, next, timerEndsAt));
  },

  deleteTagWithItems: (name) => {
    const tag = useTags.getState().find(name);
    if (!tag) return;
    const ids = new Set(get().items.filter((it) => (it.tags ?? []).includes(tag.name)).map((it) => it.id));
    set((s) => ({
      items: s.items.filter((it) => !ids.has(it.id)),
      completions: s.completions.filter((c) => !ids.has(c.itemId)),
    }));
    useTags.setState((st) => ({ tags: st.tags.filter((t) => t.id !== tag.id) }));
    sync(repository.deleteTag(tag.id, true));
  },

  // ── Mini hábitos ──────────────────────────────────────────────────────────
  addStep: (itemId, fields) => {
    const t = fields.text.trim();
    if (!t) return null;
    const own = get().steps.filter((s) => s.itemId === itemId);
    if (!isPro() && own.length >= FREE_LIMITS.stepsPerRoutine) {
      notifyError(
        i18n.t('rutina.limiteGratisPro', { count: FREE_LIMITS.stepsPerRoutine }),
      );
      useProModal.getState().show();
      return null;
    }
    const step: RoutineStep = {
      id: newId(),
      itemId,
      order: own.length,
      sets: 1,
      reps: null,
      durationSec: null,
      weightKg: null,
      restSec: null,
      note: null,
      ...fields,
      text: t.slice(0, 200),
    };
    set((s) => ({ steps: [...s.steps, step] }));
    sync(repository.createStep(step));
    return step;
  },

  updateStep: (id, patch) => {
    if (patch.text !== undefined && !patch.text.trim()) return;
    set((s) => ({
      steps: s.steps.map((st) => (st.id === id ? { ...st, ...patch } : st)),
      // Si bajan las series, las hechas no pueden quedar por encima.
      stepCompletions:
        patch.sets !== undefined
          ? s.stepCompletions.map((c) => (c.stepId === id ? { ...c, count: Math.min(c.count, patch.sets!) } : c))
          : s.stepCompletions,
    }));
    sync(repository.updateStep(id, patch));
  },

  deleteStep: (id) => {
    set((s) => ({
      steps: s.steps.filter((st) => st.id !== id),
      stepCompletions: s.stepCompletions.filter((c) => c.stepId !== id),
    }));
    sync(repository.deleteStep(id));
  },

  setStepCount: (id, count, day = todayKey()) => {
    const step = get().steps.find((st) => st.id === id);
    const n = Math.max(0, Math.min(step?.sets ?? 1, Math.round(count)));
    set((s) => {
      const others = s.stepCompletions.filter((c) => !(c.stepId === id && c.day === day));
      return { stepCompletions: n === 0 ? others : [...others, { stepId: id, day, count: n }] };
    });
    sync(enqueueStep(id, () => repository.setStepCount(id, day, n)));
  },

  // Desarchivar: vuelve a las listas. El cupo del plan lo valida el server; si lo
  // rechaza, sync avisa y resincroniza (el item vuelve a archivados).
  restoreItem: (id) => {
    set((s) => ({ items: s.items.map((it) => (it.id === id ? { ...it, archived: false } : it)) }));
    sync(repository.restoreItem(id));
  },

  // Borrado definitivo: sale de todo (también sus completadas y mini hábitos).
  deleteItem: (id) => {
    set((s) => {
      const stepIds = new Set(s.steps.filter((st) => st.itemId === id).map((st) => st.id));
      return {
        items: s.items.filter((it) => it.id !== id),
        completions: s.completions.filter((c) => c.itemId !== id),
        steps: s.steps.filter((st) => st.itemId !== id),
        stepCompletions: s.stepCompletions.filter((c) => !stepIds.has(c.stepId)),
      };
    });
    sync(repository.deleteItem(id));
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
