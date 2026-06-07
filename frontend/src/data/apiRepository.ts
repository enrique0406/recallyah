import type { Gender, Item, Note, PetState } from '../domain/types';
import { apiFetch, ApiError } from './http';
import {
  type DataSnapshot,
  type Repository,
  LocalCache,
} from './repository';

// Adaptador del puerto Repository contra la API REST. Hidrata desde el backend
// (fuente de verdad) y usa LocalCache como fallback offline.
export class ApiRepository implements Repository {
  private readonly cache: LocalCache;

  constructor(cache: LocalCache) {
    this.cache = cache;
  }

  async load(): Promise<DataSnapshot> {
    try {
      const snap = await apiFetch<DataSnapshot>('/data');
      this.cache.save(snap);
      return snap;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) throw e; // sin sesión
      // Backend caído / sin red → último snapshot conocido.
      return this.cache.load();
    }
  }

  createItem(item: Item): Promise<void> {
    return apiFetch('/items', { method: 'POST', body: item }).then(() => undefined);
  }

  createItems(items: Item[]): Promise<void> {
    return apiFetch('/items/batch', { method: 'POST', body: { items } }).then(
      () => undefined,
    );
  }

  updateItem(id: string, patch: Partial<Item>): Promise<void> {
    return apiFetch(`/items/${id}`, { method: 'PATCH', body: patch }).then(
      () => undefined,
    );
  }

  archiveItem(id: string): Promise<void> {
    return apiFetch(`/items/${id}/archive`, { method: 'PATCH' }).then(() => undefined);
  }

  reorderItems(orderedIds: string[]): Promise<void> {
    return apiFetch('/items/reorder', {
      method: 'PATCH',
      body: { orderedIds },
    }).then(() => undefined);
  }

  toggleCompletion(itemId: string, day: string): Promise<void> {
    return apiFetch('/completions/toggle', {
      method: 'POST',
      body: { itemId, day },
    }).then(() => undefined);
  }

  createNote(note: Note): Promise<void> {
    return apiFetch('/notes', { method: 'POST', body: note }).then(() => undefined);
  }

  updateNote(id: string, patch: Partial<Note>): Promise<void> {
    return apiFetch(`/notes/${id}`, { method: 'PATCH', body: patch }).then(
      () => undefined,
    );
  }

  deleteNote(id: string): Promise<void> {
    return apiFetch(`/notes/${id}`, { method: 'DELETE' }).then(() => undefined);
  }

  togglePin(id: string): Promise<void> {
    return apiFetch(`/notes/${id}/pin`, { method: 'PATCH' }).then(() => undefined);
  }

  hatchPet(gender?: Gender): Promise<PetState> {
    return apiFetch<PetState>('/pet/hatch', { method: 'POST', body: { gender } });
  }

  async touchAppDay(day: string): Promise<string[]> {
    const res = await apiFetch<{ appDays: string[] }>('/app-days/touch', {
      method: 'POST',
      body: { day },
    });
    return res.appDays;
  }
}
