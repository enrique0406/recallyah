export interface NoteEntity {
  id: string;
  userId: string;
  body: string;
  tag: string | null;
  pinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotePatch {
  body?: string;
  tag?: string | null;
  pinned?: boolean;
}

// Datos de creación. El cliente (local-first) genera id y timestamps.
export interface CreateNoteData {
  id?: string;
  body: string;
  tag?: string | null;
  pinned?: boolean;
  createdAt?: string;
  updatedAt?: string;
}
