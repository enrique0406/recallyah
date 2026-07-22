import type { Gender, Item, Note, PetState, Tag } from '../domain/types';
import { apiFetch } from './http';
import { type DataSnapshot, type Repository } from './repository';

// Adaptador del puerto Repository contra la API REST. El backend es la ÚNICA
// fuente de verdad: la app requiere internet (sin cache local ni modo offline).
export class ApiRepository implements Repository {
  load(): Promise<DataSnapshot> {
    return apiFetch<DataSnapshot>('/data');
  }

  createItem(item: Item): Promise<void> {
    return apiFetch('/items', { method: 'POST', body: item }).then(() => undefined);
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

  setCompletionCount(itemId: string, day: string, count: number): Promise<void> {
    return apiFetch('/completions/set', {
      method: 'POST',
      body: { itemId, day, count },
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

  createTag(tag: Tag): Promise<void> {
    return apiFetch('/tags', { method: 'POST', body: tag }).then(() => undefined);
  }

  updateTagColor(id: string, color: string): Promise<void> {
    return apiFetch(`/tags/${id}`, { method: 'PATCH', body: { color } }).then(
      () => undefined,
    );
  }

  updateTagSkin(id: string, skinId: string | null): Promise<void> {
    return apiFetch(`/tags/${id}/skin`, {
      method: 'PATCH',
      body: { skinId },
    }).then(() => undefined);
  }

  deleteTag(id: string): Promise<void> {
    return apiFetch(`/tags/${id}`, { method: 'DELETE' }).then(() => undefined);
  }

  setItemTags(itemId: string, tagIds: string[]): Promise<void> {
    return apiFetch(`/items/${itemId}/tags`, {
      method: 'PUT',
      body: { tagIds },
    }).then(() => undefined);
  }
}
