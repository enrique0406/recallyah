import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { GymMuscleGroup, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';

export interface ExerciseInput {
  name: string;
  muscleGroup: GymMuscleGroup;
  mediaUrl?: string | null;
}

export interface RoutineInput {
  name: string;
  blocks: Array<{
    name: string;
    exercises: Array<{
      exerciseId: string;
      sets: number;
      reps: number;
      restSec: number;
      note?: string | null;
    }>;
  }>;
}

const routineInclude = {
  blocks: {
    orderBy: { order: 'asc' },
    include: {
      exercises: {
        orderBy: { order: 'asc' },
        include: { exercise: { select: { id: true, name: true, muscleGroup: true, mediaUrl: true } } },
      },
    },
  },
} satisfies Prisma.GymRoutineInclude;

type RoutineRecord = Prisma.GymRoutineGetPayload<{ include: typeof routineInclude }>;

// Biblioteca de ejercicios + constructor de rutinas + asignación a socios.
//
// La rutina se guarda ENTERA (nombre + bloques + ejercicios) en cada "Guardar":
// el editor arma todo en el navegador y manda el documento completo. Es más
// simple y más robusto que decenas de endpoints por bloque/ejercicio, y una
// rutina tiene a lo sumo unas decenas de filas.
@Injectable()
export class GymRoutinesService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Ejercicios ─────────────────────────────────────────────────────────────

  listExercises(gym: GymContext) {
    return this.prisma.gymExercise.findMany({
      where: { gymId: gym.gymId, deletedAt: null },
      select: { id: true, name: true, muscleGroup: true, mediaUrl: true },
      orderBy: [{ muscleGroup: 'asc' }, { name: 'asc' }],
    });
  }

  createExercise(gym: GymContext, input: ExerciseInput) {
    return this.prisma.gymExercise.create({
      data: {
        gymId: gym.gymId,
        name: input.name.trim(),
        muscleGroup: input.muscleGroup,
        mediaUrl: input.mediaUrl?.trim() || null,
      },
      select: { id: true, name: true, muscleGroup: true, mediaUrl: true },
    });
  }

  async updateExercise(gym: GymContext, id: string, input: ExerciseInput) {
    await this.mustOwnExercise(gym, id, false);
    return this.prisma.gymExercise.update({
      where: { id },
      data: {
        name: input.name.trim(),
        muscleGroup: input.muscleGroup,
        mediaUrl: input.mediaUrl?.trim() || null,
      },
      select: { id: true, name: true, muscleGroup: true, mediaUrl: true },
    });
  }

  /** Se oculta de la biblioteca; las rutinas que ya lo usan lo siguen mostrando. */
  async removeExercise(gym: GymContext, id: string) {
    await this.mustOwnExercise(gym, id, false);
    await this.prisma.gymExercise.update({ where: { id }, data: { deletedAt: new Date() } });
    return { ok: true };
  }

  async restoreExercise(gym: GymContext, id: string) {
    await this.mustOwnExercise(gym, id, true);
    await this.prisma.gymExercise.update({ where: { id }, data: { deletedAt: null } });
    return { ok: true };
  }

  // ── Rutinas (plantillas) ───────────────────────────────────────────────────

  async listTemplates(gym: GymContext) {
    const routines = await this.prisma.gymRoutine.findMany({
      where: { gymId: gym.gymId, isTemplate: true, archivedAt: null },
      orderBy: { updatedAt: 'desc' },
      include: { blocks: { select: { _count: { select: { exercises: true } } } } },
    });
    // Cuántos socios activos tienen hoy una copia de cada plantilla.
    const counts = await this.prisma.gymRoutineAssignment.groupBy({
      by: ['routineId'],
      where: { gymId: gym.gymId, endedAt: null, member: { deletedAt: null } },
      _count: { _all: true },
    });
    const copies = await this.prisma.gymRoutine.findMany({
      where: { id: { in: counts.map((c) => c.routineId) } },
      select: { id: true, sourceId: true },
    });
    const bySource = new Map<string, number>();
    for (const c of copies) {
      if (c.sourceId) bySource.set(c.sourceId, (bySource.get(c.sourceId) ?? 0) + 1);
    }
    return routines.map((r) => ({
      id: r.id,
      name: r.name,
      updatedAt: r.updatedAt,
      blocks: r.blocks.length,
      exercises: r.blocks.reduce((n, b) => n + b._count.exercises, 0),
      assignedTo: bySource.get(r.id) ?? 0,
    }));
  }

  async get(gym: GymContext, id: string) {
    const r = await this.prisma.gymRoutine.findFirst({
      where: { id, gymId: gym.gymId, archivedAt: null },
      include: routineInclude,
    });
    if (!r) throw new NotFoundException('Rutina no encontrada');
    return toDto(r);
  }

  async create(gym: GymContext, input: RoutineInput) {
    await this.assertExercises(gym, input);
    const r = await this.prisma.gymRoutine.create({
      data: { gymId: gym.gymId, name: input.name.trim(), isTemplate: true, blocks: { create: blocksData(input) } },
      select: { id: true },
    });
    return r;
  }

  /** Reemplaza la rutina completa. Sirve para plantillas y para la copia de un socio. */
  async replace(gym: GymContext, id: string, input: RoutineInput) {
    await this.mustOwnRoutine(gym, id);
    await this.assertExercises(gym, input);
    await this.prisma.$transaction([
      this.prisma.gymRoutineBlock.deleteMany({ where: { routineId: id } }),
      this.prisma.gymRoutine.update({
        where: { id },
        data: { name: input.name.trim(), blocks: { create: blocksData(input) } },
      }),
    ]);
    return { id };
  }

  async duplicate(gym: GymContext, id: string) {
    const src = await this.get(gym, id);
    return this.prisma.gymRoutine.create({
      data: {
        gymId: gym.gymId,
        name: `${src.name} (copia)`,
        isTemplate: true,
        blocks: { create: blocksData(src) },
      },
      select: { id: true },
    });
  }

  async archive(gym: GymContext, id: string) {
    await this.mustOwnRoutine(gym, id);
    await this.prisma.gymRoutine.update({ where: { id }, data: { archivedAt: new Date() } });
    return { ok: true };
  }

  async unarchive(gym: GymContext, id: string) {
    const res = await this.prisma.gymRoutine.updateMany({
      where: { id, gymId: gym.gymId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    if (res.count !== 1) throw new NotFoundException('Rutina no encontrada');
    return { ok: true };
  }

  // ── Asignación ─────────────────────────────────────────────────────────────

  /**
   * Asigna la plantilla a uno o varios socios. A cada uno le queda una COPIA
   * propia (isTemplate=false), y su rutina anterior se cierra (endedAt).
   */
  async assign(gym: GymContext, templateId: string, memberIds: string[]) {
    const tpl = await this.get(gym, templateId);
    const ids = [...new Set(memberIds)];
    const members = await this.prisma.gymMember.findMany({
      where: { id: { in: ids }, gymId: gym.gymId, deletedAt: null },
      select: { id: true },
    });
    if (members.length !== ids.length) throw new NotFoundException('Algún miembro no existe');

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.gymRoutineAssignment.updateMany({
        where: { gymId: gym.gymId, memberId: { in: ids }, endedAt: null },
        data: { endedAt: now },
      });
      for (const m of members) {
        const copy = await tx.gymRoutine.create({
          data: {
            gymId: gym.gymId,
            name: tpl.name,
            isTemplate: false,
            sourceId: tpl.id,
            blocks: { create: blocksData(tpl) },
          },
          select: { id: true },
        });
        await tx.gymRoutineAssignment.create({
          data: { gymId: gym.gymId, memberId: m.id, routineId: copy.id, assignedByEmail: gym.email },
        });
      }
    });
    return { assigned: members.length };
  }

  async memberRoutine(gym: GymContext, memberId: string) {
    const a = await this.prisma.gymRoutineAssignment.findFirst({
      where: { gymId: gym.gymId, memberId, endedAt: null, member: { deletedAt: null } },
      include: { routine: { include: routineInclude } },
    });
    return a ? { assignedAt: a.assignedAt, assignedBy: a.assignedByEmail, routine: toDto(a.routine) } : null;
  }

  async unassign(gym: GymContext, memberId: string) {
    await this.prisma.gymRoutineAssignment.updateMany({
      where: { gymId: gym.gymId, memberId, endedAt: null },
      data: { endedAt: new Date() },
    });
    return { ok: true };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  /** Todos los ejercicios de la rutina tienen que ser de ESTE gym. */
  private async assertExercises(gym: GymContext, input: RoutineInput) {
    const ids = [...new Set(input.blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId)))];
    if (ids.length === 0) return;
    const n = await this.prisma.gymExercise.count({ where: { id: { in: ids }, gymId: gym.gymId } });
    if (n !== ids.length) throw new BadRequestException('La rutina tiene ejercicios que no son de este gimnasio');
  }

  private async mustOwnRoutine(gym: GymContext, id: string) {
    const r = await this.prisma.gymRoutine.findFirst({
      where: { id, gymId: gym.gymId, archivedAt: null },
      select: { id: true },
    });
    if (!r) throw new NotFoundException('Rutina no encontrada');
  }

  private async mustOwnExercise(gym: GymContext, id: string, deleted: boolean) {
    const e = await this.prisma.gymExercise.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: deleted ? { not: null } : null },
      select: { id: true },
    });
    if (!e) throw new NotFoundException('Ejercicio no encontrado');
  }
}

function blocksData(input: RoutineInput) {
  return input.blocks.map((b, bi) => ({
    name: b.name.trim(),
    order: bi,
    exercises: {
      create: b.exercises.map((e, ei) => ({
        exerciseId: e.exerciseId,
        order: ei,
        sets: e.sets,
        reps: e.reps,
        restSec: e.restSec,
        note: e.note?.trim() || null,
      })),
    },
  }));
}

function toDto(r: RoutineRecord) {
  return {
    id: r.id,
    name: r.name,
    isTemplate: r.isTemplate,
    updatedAt: r.updatedAt,
    blocks: r.blocks.map((b) => ({
      id: b.id,
      name: b.name,
      exercises: b.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        name: e.exercise.name,
        muscleGroup: e.exercise.muscleGroup,
        mediaUrl: e.exercise.mediaUrl,
        sets: e.sets,
        reps: e.reps,
        restSec: e.restSec,
        note: e.note,
      })),
    })),
  };
}
