import type { Gender, Item, Note, PetState } from '../domain/types';
import { EMPTY_PET } from '../domain/pet';

// Snapshot completo del dominio. La fuente de verdad es el backend; localStorage
// queda como cache/fallback offline.
export interface DataSnapshot {
  items: Item[];
  completions: { id: string; itemId: string; day: string }[];
  notes: Note[];
  pet: PetState;
  appDays: string[];
}

export const EMPTY_SNAPSHOT: DataSnapshot = {
  items: [],
  completions: [],
  notes: [],
  pet: { ...EMPTY_PET },
  appDays: [],
};

// ---------------------------------------------------------------------------
// PUERTO de datos. Antes era load()/save(snapshot) contra localStorage; ahora
// es granular y se implementa contra la API REST (ApiRepository). El store hace
// updates optimistas y escribe la cache local; estas llamadas sincronizan.
// ---------------------------------------------------------------------------
export interface Repository {
  load(): Promise<DataSnapshot>;
  createItem(item: Item): Promise<void>;
  createItems(items: Item[]): Promise<void>;
  updateItem(id: string, patch: Partial<Item>): Promise<void>;
  archiveItem(id: string): Promise<void>;
  reorderItems(orderedIds: string[]): Promise<void>;
  toggleCompletion(itemId: string, day: string): Promise<void>;
  createNote(note: Note): Promise<void>;
  updateNote(id: string, patch: Partial<Note>): Promise<void>;
  deleteNote(id: string): Promise<void>;
  togglePin(id: string): Promise<void>;
  hatchPet(gender?: Gender): Promise<PetState>;
  touchAppDay(day: string): Promise<string[]>;
}

// ---------------------------------------------------------------------------
// Cache local (offline). Guarda el último snapshot conocido.
// ---------------------------------------------------------------------------
const CACHE_KEY = 'recallyah:cache:v1';

export class LocalCache {
  load(): DataSnapshot {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return { ...EMPTY_SNAPSHOT };
      const parsed = JSON.parse(raw) as Partial<DataSnapshot>;
      return {
        items: parsed.items ?? [],
        completions: parsed.completions ?? [],
        notes: parsed.notes ?? [],
        pet: { ...EMPTY_PET, ...(parsed.pet ?? {}) },
        appDays: parsed.appDays ?? [],
      };
    } catch {
      return { ...EMPTY_SNAPSHOT };
    }
  }

  save(snapshot: DataSnapshot): void {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  }

  clear(): void {
    localStorage.removeItem(CACHE_KEY);
  }
}

export const localCache = new LocalCache();
