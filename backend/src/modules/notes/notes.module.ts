import { Module } from '@nestjs/common';
import { NotesController } from './infrastructure/http/notes.controller';
import { PrismaNoteRepository } from './infrastructure/persistence/prisma-note.repository';
import { NOTE_REPOSITORY } from './domain/note.repository.port';
import {
  CreateNoteUseCase,
  DeleteNoteUseCase,
  ListNotesUseCase,
  TogglePinUseCase,
  UpdateNoteUseCase,
} from './application/use-cases/note.use-cases';

const repoProvider = { provide: NOTE_REPOSITORY, useClass: PrismaNoteRepository };

@Module({
  controllers: [NotesController],
  providers: [
    repoProvider,
    CreateNoteUseCase,
    UpdateNoteUseCase,
    DeleteNoteUseCase,
    TogglePinUseCase,
    ListNotesUseCase,
  ],
  exports: [repoProvider, ListNotesUseCase],
})
export class NotesModule {}
