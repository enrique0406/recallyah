import type { CreateNoteData, NoteEntity, NotePatch } from './note.entity';

export interface NoteRepository {
  create(userId: string, data: CreateNoteData): Promise<NoteEntity>;
  update(userId: string, id: string, patch: NotePatch): Promise<NoteEntity>;
  delete(userId: string, id: string): Promise<void>;
  togglePin(userId: string, id: string): Promise<NoteEntity>;
  findAllByUser(userId: string): Promise<NoteEntity[]>;
}

export const NOTE_REPOSITORY = Symbol('NOTE_REPOSITORY');
