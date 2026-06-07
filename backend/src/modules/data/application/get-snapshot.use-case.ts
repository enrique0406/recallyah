import { Injectable } from '@nestjs/common';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import { ListCompletionsUseCase } from '../../completions/application/use-cases/completion.use-cases';
import { ListNotesUseCase } from '../../notes/application/use-cases/note.use-cases';
import { GetPetUseCase } from '../../pet/application/use-cases/pet.use-cases';
import { ListAppDaysUseCase } from '../../app-days/application/use-cases/app-day.use-cases';
import type { ItemEntity } from '../../items/domain/item.entity';
import type { NoteEntity } from '../../notes/domain/note.entity';
import type { PetStateEntity } from '../../pet/domain/pet.entity';
import type { CompletionEntity } from '../../completions/domain/completion.entity';

// Snapshot en la MISMA forma que DataSnapshot del frontend (sin userId,
// fechas en ISO, opcionales ausentes en vez de null donde aplica).
export interface SnapshotDto {
  items: ReturnType<typeof toItemDto>[];
  completions: { id: string; itemId: string; day: string }[];
  notes: ReturnType<typeof toNoteDto>[];
  pet: ReturnType<typeof toPetDto>;
  appDays: string[];
}

function toItemDto(it: ItemEntity) {
  return {
    id: it.id,
    text: it.text,
    startTime: it.startTime ?? undefined,
    endTime: it.endTime ?? undefined,
    days: it.days ?? undefined,
    tag: it.tag ?? undefined,
    isHabit: it.isHabit,
    order: it.order,
    archived: it.archived,
    createdAt: it.createdAt.toISOString(),
    target: it.target ?? undefined,
  };
}

function toNoteDto(n: NoteEntity) {
  return {
    id: n.id,
    body: n.body,
    tag: n.tag ?? undefined,
    pinned: n.pinned,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

function toPetDto(p: PetStateEntity) {
  return {
    eclosionado: p.eclosionado,
    tipo: p.tipo,
    fase: p.fase,
    nacidoEl: p.nacidoEl ? p.nacidoEl.toISOString() : null,
    puntos: p.puntos,
  };
}

@Injectable()
export class GetSnapshotUseCase {
  constructor(
    private readonly listItems: ListItemsUseCase,
    private readonly listCompletions: ListCompletionsUseCase,
    private readonly listNotes: ListNotesUseCase,
    private readonly getPet: GetPetUseCase,
    private readonly listAppDays: ListAppDaysUseCase,
  ) {}

  async execute(userId: string): Promise<SnapshotDto> {
    const [items, completions, notes, pet, appDays] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
      this.listNotes.execute(userId),
      this.getPet.execute(userId),
      this.listAppDays.execute(userId),
    ]);

    return {
      items: items.map(toItemDto),
      completions: completions.map((c: CompletionEntity) => ({
        id: c.id,
        itemId: c.itemId,
        day: c.day,
      })),
      notes: notes.map(toNoteDto),
      pet: toPetDto(pet),
      appDays,
    };
  }
}
