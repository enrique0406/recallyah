import type { Gender, Item, Note, PetState, Tag } from '../domain/types';
import { EMPTY_PET } from '../domain/pet';

// Snapshot completo del dominio. La fuente de verdad (y la ÚNICA) es el backend:
// la app requiere internet para funcionar; no hay cache local.
export interface DataSnapshot {
  items: Item[];
  completions: { id: string; itemId: string; day: string; count: number }[];
  notes: Note[];
  pet: PetState;
  appDays: string[];
  tags: Tag[];
}

export const EMPTY_SNAPSHOT: DataSnapshot = {
  items: [],
  completions: [],
  notes: [],
  pet: { ...EMPTY_PET },
  appDays: [],
  tags: [],
};

// ---------------------------------------------------------------------------
// PUERTO de datos. Antes era load()/save(snapshot) contra localStorage; ahora
// es granular y se implementa contra la API REST (ApiRepository). El store hace
// updates optimistas y escribe la cache local; estas llamadas sincronizan.
// ---------------------------------------------------------------------------
export interface Repository {
  load(): Promise<DataSnapshot>;
  createItem(item: Item): Promise<void>;
  updateItem(id: string, patch: Partial<Item>): Promise<void>;
  archiveItem(id: string): Promise<void>;
  reorderItems(orderedIds: string[]): Promise<void>;
  toggleCompletion(itemId: string, day: string): Promise<void>;
  // Fija las veces hechas ese día (hábitos con varias/día). count=0 borra.
  setCompletionCount(itemId: string, day: string, count: number): Promise<void>;
  createNote(note: Note): Promise<void>;
  updateNote(id: string, patch: Partial<Note>): Promise<void>;
  deleteNote(id: string): Promise<void>;
  togglePin(id: string): Promise<void>;
  hatchPet(gender?: Gender): Promise<PetState>;
  touchAppDay(day: string): Promise<string[]>;
  // Tags (PLAN GRATIS): granular, un método por operación (como items).
  createTag(tag: Tag): Promise<void>;
  updateTagColor(id: string, color: string): Promise<void>;
  // Equipar/des-equipar el skin de una etiqueta (id de skin, o null).
  updateTagSkin(id: string, skinId: string | null): Promise<void>;
  deleteTag(id: string): Promise<void>;
  // Reemplaza el set de tags de un item (filas item_tags) por estos tagIds.
  setItemTags(itemId: string, tagIds: string[]): Promise<void>;
}
