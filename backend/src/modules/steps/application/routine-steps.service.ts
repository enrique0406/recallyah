import { assertNotGymManaged } from '../../items/domain/gym-managed';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { PlanService } from '../../billing/application/plan.service';
import { FREE_STEPS_PER_ROUTINE, itemKind } from '../../../core/domain/plan-limits';
import { localNow } from '../../../core/domain/tz';

/**
 * Un mini hábito, como un ejercicio de una rutina de gimnasio:
 *   series × repeticiones (3 × 12), series × tiempo (3 × 30 s) o check simple
 *   (sin reps ni tiempo); peso y descanso opcionales.
 */
export interface StepInput {
  text?: string;
  sets?: number;
  reps?: number | null;
  durationSec?: number | null;
  weightKg?: number | null;
  restSec?: number | null;
  note?: string | null;
}

export interface StepDto {
  id: string;
  itemId: string;
  text: string;
  order: number;
  sets: number;
  reps: number | null;
  durationSec: number | null;
  weightKg: number | null;
  restSec: number | null;
  note: string | null;
  /** Imagen/GIF del ejercicio (link). Solo lectura: lo pone el gimnasio. */
  mediaUrl: string | null;
  /** Video de YouTube del ejercicio (link). Solo lectura. */
  youtubeUrl: string | null;
}

export interface StepCompletionDto {
  stepId: string;
  day: string;
  /** Series hechas ese día. Completo = count >= sets. */
  count: number;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// Mini hábitos de una rutina (ver el bloque MINI HÁBITOS en schema.prisma).
//
// Reglas:
//   · solo cuelgan de una RUTINA propia, viva (no de un hábito ni de un evento);
//   · si la rutina está congelada (downgrade Pro → Free) no se tocan, igual que
//     la rutina misma;
//   · plan gratis: hasta FREE_STEPS_PER_ROUTINE por rutina; Pro sin tope;
//   · se marcan serie por serie, por día, y nunca en un día futuro.
@Injectable()
export class RoutineStepsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plan: PlanService,
  ) {}

  async create(userId: string, itemId: string, input: StepInput, id?: string): Promise<StepDto> {
    await assertNotGymManaged(this.prisma, userId, itemId);
    await this.mustOwnRoutine(userId, itemId);
    await this.plan.assertNotFrozen(userId, itemId);

    // Reintento del cliente con el mismo id (offline → online): devolver el que ya
    // existe ANTES de contar el cupo, o el reintento chocaría contra su propio tope.
    if (id) {
      const existing = await this.prisma.routineStep.findFirst({ where: { id, userId } });
      if (existing) return toDto(existing);
    }

    const [user, count] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { isPro: true } }),
      this.prisma.routineStep.count({ where: { itemId } }),
    ]);
    if (!user?.isPro && count >= FREE_STEPS_PER_ROUTINE) {
      throw new ForbiddenException(
        `El plan gratis permite ${FREE_STEPS_PER_ROUTINE} mini hábitos por rutina. Pasá a Pro para agregar más.`,
      );
    }

    const data = fields({ sets: 1, ...input });
    if (!data.text) throw new BadRequestException('El mini hábito necesita un nombre');
    try {
      const s = await this.prisma.routineStep.create({
        data: { ...(id ? { id } : {}), userId, itemId, order: count, ...data, text: data.text },
      });
      return toDto(s);
    } catch (e) {
      if (id && e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const s = await this.prisma.routineStep.findFirst({ where: { id, userId } });
        if (s) return toDto(s);
      }
      throw e;
    }
  }

  async update(userId: string, id: string, patch: StepInput & { order?: number }): Promise<StepDto> {
    const step = await this.mustOwnStep(userId, id);
    await assertNotGymManaged(this.prisma, userId, step.itemId);
    await this.plan.assertNotFrozen(userId, step.itemId);
    const s = await this.prisma.routineStep.update({
      where: { id },
      data: { ...fields(patch), ...(patch.order !== undefined ? { order: patch.order } : {}) },
    });
    return toDto(s);
  }

  async remove(userId: string, id: string): Promise<void> {
    const step = await this.mustOwnStep(userId, id);
    await assertNotGymManaged(this.prisma, userId, step.itemId);
    await this.plan.assertNotFrozen(userId, step.itemId);
    await this.prisma.routineStep.delete({ where: { id } });
  }

  async reorder(userId: string, itemId: string, orderedIds: string[]): Promise<void> {
    await assertNotGymManaged(this.prisma, userId, itemId);
    await this.mustOwnRoutine(userId, itemId);
    await this.plan.assertNotFrozen(userId, itemId);
    const owned = await this.prisma.routineStep.count({ where: { itemId, id: { in: orderedIds } } });
    if (owned !== new Set(orderedIds).size) throw new NotFoundException('Mini hábito no encontrado');
    await this.prisma.$transaction(
      orderedIds.map((sid, order) => this.prisma.routineStep.update({ where: { id: sid }, data: { order } })),
    );
  }

  /**
   * Fija las series hechas de un mini hábito en un día (0 = borra). Se recorta a
   * las series del ejercicio. Idempotente.
   */
  async setCount(userId: string, id: string, day: string, count: number): Promise<{ count: number }> {
    if (!DAY_RE.test(day)) throw new BadRequestException('Día inválido');
    const step = await this.mustOwnStep(userId, id);
    await this.plan.assertNotFrozen(userId, step.itemId);
    const n = Math.max(0, Math.min(step.sets, Math.round(count)));

    if (n === 0) {
      await this.prisma.routineStepCompletion.deleteMany({ where: { stepId: id, day } });
      return { count: 0 };
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
    if (day > localNow(user?.timezone ?? 'UTC').day) {
      throw new BadRequestException('No es posible completar un día futuro.');
    }
    try {
      await this.prisma.routineStepCompletion.upsert({
        where: { stepId_day: { stepId: id, day } },
        create: { userId, stepId: id, day, count: n },
        update: { count: n },
      });
    } catch (e) {
      // Dos toques seguidos crean la fila a la vez: el upsert de Prisma en MySQL
      // no es atómico y el segundo choca con el único (stepId, day). Ya existe →
      // basta con actualizarla.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      await this.prisma.routineStepCompletion.update({
        where: { stepId_day: { stepId: id, day } },
        data: { count: n },
      });
    }
    return { count: n };
  }

  /** Para el snapshot: los pasos del usuario y sus series hechas desde `sinceDay`. */
  async snapshot(userId: string, sinceDay: string): Promise<{ steps: StepDto[]; stepCompletions: StepCompletionDto[] }> {
    const [steps, done] = await Promise.all([
      this.prisma.routineStep.findMany({
        where: { userId, item: { deletedAt: null } },
        orderBy: [{ itemId: 'asc' }, { order: 'asc' }],
      }),
      this.prisma.routineStepCompletion.findMany({
        where: { userId, day: { gte: sinceDay } },
        select: { stepId: true, day: true, count: true },
      }),
    ]);
    return { steps: steps.map(toDto), stepCompletions: done };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private async mustOwnRoutine(userId: string, itemId: string) {
    const it = await this.prisma.item.findFirst({
      where: { id: itemId, userId, deletedAt: null },
      select: { date: true, isHabit: true },
    });
    if (!it) throw new NotFoundException('Rutina no encontrada');
    if (itemKind(it) !== 'routine') {
      throw new BadRequestException('Solo las rutinas tienen mini hábitos');
    }
  }

  private async mustOwnStep(userId: string, id: string) {
    const s = await this.prisma.routineStep.findFirst({
      where: { id, userId },
      select: { itemId: true, sets: true },
    });
    if (!s) throw new NotFoundException('Mini hábito no encontrado');
    return s;
  }
}

/**
 * Normaliza la entrada: un ejercicio se cuenta por repeticiones O por tiempo,
 * nunca por las dos (si llegan ambas, gana el tiempo solo si no hay reps).
 */
function fields(input: StepInput) {
  const out: {
    text?: string;
    sets?: number;
    reps?: number | null;
    durationSec?: number | null;
    weightKg?: Prisma.Decimal | null;
    restSec?: number | null;
    note?: string | null;
  } = {};
  if (input.text !== undefined) {
    const t = input.text.trim();
    if (!t) throw new BadRequestException('El mini hábito necesita un nombre');
    out.text = t.slice(0, 200);
  }
  if (input.sets !== undefined) out.sets = input.sets;
  if (input.reps !== undefined) {
    out.reps = input.reps;
    if (input.reps !== null) out.durationSec = null;
  }
  if (input.durationSec !== undefined && !(input.reps !== undefined && input.reps !== null)) {
    out.durationSec = input.durationSec;
    if (input.durationSec !== null) out.reps = null;
  }
  if (input.weightKg !== undefined) out.weightKg = input.weightKg === null ? null : new Prisma.Decimal(input.weightKg);
  if (input.restSec !== undefined) out.restSec = input.restSec;
  if (input.note !== undefined) out.note = input.note?.trim() ? input.note.trim().slice(0, 300) : null;
  return out;
}

function toDto(s: {
  id: string;
  itemId: string;
  text: string;
  order: number;
  sets: number;
  reps: number | null;
  durationSec: number | null;
  weightKg: Prisma.Decimal | null;
  restSec: number | null;
  note: string | null;
  mediaUrl: string | null;
  youtubeUrl: string | null;
}): StepDto {
  return {
    id: s.id,
    itemId: s.itemId,
    text: s.text,
    order: s.order,
    sets: s.sets,
    reps: s.reps,
    durationSec: s.durationSec,
    weightKg: s.weightKg === null ? null : Number(s.weightKg),
    restSec: s.restSec,
    note: s.note,
    mediaUrl: s.mediaUrl,
    youtubeUrl: s.youtubeUrl,
  };
}
