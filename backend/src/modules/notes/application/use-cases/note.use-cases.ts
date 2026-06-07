import { Inject, Injectable } from '@nestjs/common';
import { NOTE_REPOSITORY, type NoteRepository } from '../../domain/note.repository.port';
import type { CreateNoteData, NoteEntity, NotePatch } from '../../domain/note.entity';

@Injectable()
export class CreateNoteUseCase {
  constructor(@Inject(NOTE_REPOSITORY) private readonly repo: NoteRepository) {}
  execute(userId: string, data: CreateNoteData): Promise<NoteEntity> {
    return this.repo.create(userId, data);
  }
}

@Injectable()
export class UpdateNoteUseCase {
  constructor(@Inject(NOTE_REPOSITORY) private readonly repo: NoteRepository) {}
  execute(userId: string, id: string, patch: NotePatch): Promise<NoteEntity> {
    return this.repo.update(userId, id, patch);
  }
}

@Injectable()
export class DeleteNoteUseCase {
  constructor(@Inject(NOTE_REPOSITORY) private readonly repo: NoteRepository) {}
  execute(userId: string, id: string): Promise<void> {
    return this.repo.delete(userId, id);
  }
}

@Injectable()
export class TogglePinUseCase {
  constructor(@Inject(NOTE_REPOSITORY) private readonly repo: NoteRepository) {}
  execute(userId: string, id: string): Promise<NoteEntity> {
    return this.repo.togglePin(userId, id);
  }
}

@Injectable()
export class ListNotesUseCase {
  constructor(@Inject(NOTE_REPOSITORY) private readonly repo: NoteRepository) {}
  execute(userId: string): Promise<NoteEntity[]> {
    return this.repo.findAllByUser(userId);
  }
}
