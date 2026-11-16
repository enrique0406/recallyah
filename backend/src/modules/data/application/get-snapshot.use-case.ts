import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import {
  FinalizeExpiredTimersUseCase,
  ListRecentCompletionsUseCase,
  SNAPSHOT_WINDOW_DAYS,
} from '../../completions/application/use-cases/completion.use-cases';
import {
  RoutineStepsService,
  type StepCompletionDto,
  type StepDto,
} from '../../steps/application/routine-steps.service';
import { ListNotesUseCase } from '../../notes/application/use-cases/note.use-cases';
import { GetPetUseCase } from '../../pet/application/use-cases/pet.use-cases';
import { ListAppDaysUseCase } from '../../app-days/application/use-cases/app-day.use-cases';
import { ListTagsUseCase } from '../../tags/application/use-cases/tag.use-cases';
import type { ItemEntity } from '../../items/domain/item.entity';
import type { NoteEntity } from '../../notes/domain/note.entity';
import type { PetStateEntity } from '../../pet/domain/pet.entity';
import type { CompletionEntity } from '../../completions/domain/completion.entity';
import type { TagEntity } from '../../tags/domain/tag.entity';
import { StreakService } from '../../streak/streak.service';

// Snapshot en la MISMA forma que DataSnapshot del frontend (sin userId,
// fechas en ISO, opcionales ausentes en vez de null donde aplica).
export interface SnapshotDto {
  items: ReturnType<typeof toItemDto>[];
  completions: {
    id: string;
    itemId: string;
    day: string;
    count: number;
    timerEndsAt?: string;
  }[];
  notes: ReturnType<typeof toNoteDto>[];
  pet: ReturnType<typeof toPetDto>;
  appDays: string[];
  streakSaves: string[];
  tags: ReturnType<typeof toTagDto>[];
  onboardingProfile: Prisma.JsonValue | null;
  // Mini hábitos de las rutinas y sus marcas (misma ventana que las completions).
  steps: StepDto[];
  stepCompletions: StepCompletionDto[];
}

function toItemDto(it: ItemEntity) {
  return {
    id: it.id,
    text: it.text,
    startTime: it.startTime ?? undefined,
    endTime: it.endTime ?? undefined,
    reminderTime: it.reminderTime ?? undefined,
    date: it.date ?? undefined,
    days: it.days ?? undefined,
    tag: it.tag ?? undefined,
    isHabit: it.isHabit,
    order: it.order,
    archived: it.archived,
    frozen: it.frozen,
    fromGym: it.fromGym ? true : undefined,
    createdAt: it.createdAt.toISOString(),
    target: it.target ?? undefined,
    repDurationMin: it.repDurationMin ?? undefined,
    tags: it.tags, // nombres de tag adjuntos (vía item_tags)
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

function toTagDto(t: TagEntity) {
  return { id: t.id, name: t.name, color: t.color, skinId: t.skinId ?? null };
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
    // ACOTADO (últimos SNAPSHOT_WINDOW_DAYS días), no el historial completo: este
    // snapshot se pide en CADA arranque de la app, y traía todas las completions
    // de siempre — una cuenta de un año pasa las 1.000 filas y una intensa llega a
    // 10.000, o sea ~1 MB de JSON por carga, más el costo de serializarlo en el
    // event loop.
    private readonly listCompletions: ListRecentCompletionsUseCase,
    private readonly finalizeTimers: FinalizeExpiredTimersUseCase,
    private readonly listNotes: ListNotesUseCase,
    private readonly getPet: GetPetUseCase,
    private readonly listAppDays: ListAppDaysUseCase,
    private readonly listTags: ListTagsUseCase,
    private readonly routineSteps: RoutineStepsService,
    private readonly prisma: PrismaService,
    private readonly streak: StreakService,
  ) {}

  async execute(userId: string): Promise<SnapshotDto> {
    // Si el cronómetro venció con la app cerrada, acá se marca la repetición.
    await this.finalizeTimers.execute(userId);

    const sinceDay = new Date(Date.now() - SNAPSHOT_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    const [items, completions, notes, pet, appDays, tags, user, steps, streakSaves] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
      this.listNotes.execute(userId),
      this.getPet.execute(userId),
      this.listAppDays.execute(userId),
      this.listTags.execute(userId),
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.routineSteps.snapshot(userId, sinceDay),
      this.streak.savedDays(userId),
    ]);

    return {
      items: items.map(toItemDto),
      completions: completions.map((c: CompletionEntity) => ({
        id: c.id,
        itemId: c.itemId,
        day: c.day,
        count: c.count,
        timerEndsAt: c.timerEndsAt ? c.timerEndsAt.toISOString() : undefined,
      })),
      notes: notes.map(toNoteDto),
      pet: toPetDto(pet),
      appDays,
      // Días salvados (protector, video o pago): cuentan para la racha.
      streakSaves,
      tags: tags.map(toTagDto),
      onboardingProfile:
        (user as { onboardingProfile?: Prisma.JsonValue | null } | null)?.onboardingProfile ?? null,
      steps: steps.steps,
      stepCompletions: steps.stepCompletions,
    };
  }
}
