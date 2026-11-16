import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { GymJoinService } from './gym-join.service';
import { GymAuditService } from './gym-audit.service';
import { isDayKey } from '../domain/membership';
import type { GymMuscleGroup, GymRoutineLevel, Prisma } from '@prisma/client';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { EXERCISE_LIBRARY } from '../domain/exercise-library';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';

export interface ExerciseInput {
  name: string;
  muscleGroup: GymMuscleGroup;
  mediaUrl?: string | null;
  youtubeUrl?: string | null;
}

const FOCUS_LABEL: Record<string, string> = { LEGS: 'Pierna', CHEST: 'Pecho', BACK: 'Espalda', ARMS: 'Brazo', FULL_BODY: 'Full body' };
const LEVEL_LABEL: Record<GymRoutineLevel, string> = { BEGINNER: 'Principiante', INTERMEDIATE: 'Promedio', ADVANCED: 'Avanzado' };

export interface RoutineInput {
  name: string;
  /** Enfoque y nivel del asistente; con ambos, el nombre se genera solo. */
  focus?: GymMuscleGroup | null;
  level?: GymRoutineLevel | null;
  /** Sede para la que sirve; null = todas. Sin esta clave no se cambia. */
  branchId?: string | null;
  blocks: Array<{
    name: string;
    /** Días de la semana (0 = domingo … 6 = sábado). */
    days?: number[];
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
        include: { exercise: { select: { id: true, name: true, muscleGroup: true, mediaUrl: true, youtubeUrl: true } } },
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly join: GymJoinService,
    private readonly audit: GymAuditService,
  ) {}

  // ── Ejercicios ─────────────────────────────────────────────────────────────

  listExercises(gym: GymContext) {
    return this.prisma.gymExercise.findMany({
      where: { gymId: gym.gymId, deletedAt: null },
      select: { id: true, name: true, muscleGroup: true, mediaUrl: true, youtubeUrl: true },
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
        youtubeUrl: input.youtubeUrl?.trim() || null,
      },
      select: { id: true, name: true, muscleGroup: true, mediaUrl: true, youtubeUrl: true },
    });
  }

  /** Importar ejercicios desde Excel: los que ya existen (mismo nombre) se omiten. */
  async importExercises(gym: GymContext, rows: Array<{ name?: unknown; muscleGroup?: unknown; mediaUrl?: unknown }>) {
    const norm = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const groups = new Set<string>(['CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO', 'FULL_BODY']);
    const existing = await this.prisma.gymExercise.findMany({ where: { gymId: gym.gymId, deletedAt: null }, select: { name: true } });
    const seen = new Set(existing.map((e) => norm(e.name)));
    const data: Array<{ gymId: string; name: string; muscleGroup: GymMuscleGroup; mediaUrl: string | null }> = [];
    let skipped = 0;
    for (const r of rows) {
      const name = String(r.name ?? '').trim().slice(0, 120);
      const group = String(r.muscleGroup ?? '');
      if (name.length < 2 || !groups.has(group) || seen.has(norm(name))) {
        skipped++;
        continue;
      }
      seen.add(norm(name));
      const url = String(r.mediaUrl ?? '').trim();
      data.push({ gymId: gym.gymId, name, muscleGroup: group as GymMuscleGroup, mediaUrl: /^https?:\/\//.test(url) ? url.slice(0, 1024) : null });
    }
    if (data.length) await this.prisma.gymExercise.createMany({ data });
    return { created: data.length, skipped };
  }

  /** Imagen propia de un ejercicio: se valida por contenido (no por nombre) y se guarda con nombre aleatorio. */
  async saveExerciseImage(gym: GymContext, file?: { buffer: Buffer }) {
    if (!file?.buffer?.length) throw new BadRequestException('Elija una imagen');
    const b = file.buffer;
    const ext =
      b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
        ? 'jpg'
        : b.subarray(0, 4).toString('hex') === '89504e47'
          ? 'png'
          : b.subarray(0, 4).toString('ascii') === 'GIF8'
            ? 'gif'
            : b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP'
              ? 'webp'
              : null;
    if (!ext) throw new BadRequestException('La imagen debe ser JPG, PNG, GIF o WEBP');
    const dir = join(process.cwd(), 'assets', 'uploads', gym.gymId);
    await mkdir(dir, { recursive: true });
    const name = `${randomUUID()}.${ext}`;
    await writeFile(join(dir, name), b);
    const base = (process.env.PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/$/, '');
    return { url: `${base}/media/uploads/${gym.gymId}/${name}` };
  }

  /** Carga la biblioteca base (con imagen de referencia). Idempotente: omite los nombres que ya existen. */
  async seedBaseLibrary(gym: GymContext) {
    const norm = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const base = (process.env.PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/$/, '');
    const existing = await this.prisma.gymExercise.findMany({ where: { gymId: gym.gymId, deletedAt: null }, select: { id: true, name: true, mediaUrl: true } });
    const byName = new Map(existing.map((e) => [norm(e.name), e]));
    const data: Array<{ gymId: string; name: string; muscleGroup: GymMuscleGroup; mediaUrl: string }> = [];
    for (const e of EXERCISE_LIBRARY) {
      const mediaUrl = `${base}/media/exercises/${e.file}`;
      const have = byName.get(norm(e.name));
      if (!have) data.push({ gymId: gym.gymId, name: e.name, muscleGroup: e.muscleGroup, mediaUrl });
      else if (!have.mediaUrl) await this.prisma.gymExercise.update({ where: { id: have.id }, data: { mediaUrl } });
    }
    if (data.length) await this.prisma.gymExercise.createMany({ data });
    return { created: data.length, skipped: EXERCISE_LIBRARY.length - data.length };
  }

  async updateExercise(gym: GymContext, id: string, input: ExerciseInput) {
    await this.mustOwnExercise(gym, id, false);
    return this.prisma.gymExercise.update({
      where: { id },
      data: {
        name: input.name.trim(),
        muscleGroup: input.muscleGroup,
        mediaUrl: input.mediaUrl?.trim() || null,
        youtubeUrl: input.youtubeUrl?.trim() || null,
      },
      select: { id: true, name: true, muscleGroup: true, mediaUrl: true, youtubeUrl: true },
    });
  }

  /** Se oculta de la biblioteca; las rutinas que ya lo usan lo siguen mostrando. */
  async removeExercise(gym: GymContext, id: string) {
    const e = await this.mustOwnExercise(gym, id, false);
    await this.prisma.gymExercise.update({ where: { id }, data: { deletedAt: new Date() } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'exercise.remove', { name: e.name, exerciseId: id });
    return { ok: true };
  }

  async restoreExercise(gym: GymContext, id: string) {
    await this.mustOwnExercise(gym, id, true);
    await this.prisma.gymExercise.update({ where: { id }, data: { deletedAt: null } });
    return { ok: true };
  }

  // ── Rutinas (plantillas) ───────────────────────────────────────────────────

  /** Sede válida de este gimnasio, o null (= todas las sedes). */
  private async branchOrNull(gym: GymContext, id?: string | null) {
    if (!id) return null;
    const ok = await this.prisma.gymBranch.count({ where: { id, gymId: gym.gymId } });
    if (!ok) throw new BadRequestException('Esa sede no existe');
    return id;
  }

  async listTemplates(gym: GymContext, branchId?: string) {
    const routines = await this.prisma.gymRoutine.findMany({
      where: { gymId: gym.gymId, isTemplate: true, archivedAt: null, ...(branchId && { OR: [{ branchId: null }, { branchId }] }) },
      orderBy: { updatedAt: 'desc' },
      include: { blocks: { select: { days: true, _count: { select: { exercises: true } } } } },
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
      focus: r.focus,
      level: r.level,
      branchId: r.branchId,
      updatedAt: r.updatedAt,
      blocks: r.blocks.length,
      days: [...new Set(r.blocks.flatMap((b) => parseDays(b.days)))].sort(),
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
    const meta = routineMeta(input);
    const r = await this.prisma.gymRoutine.create({
      data: { gymId: gym.gymId, name: meta.name, focus: meta.focus, level: meta.level, isTemplate: true, branchId: await this.branchOrNull(gym, input.branchId), blocks: { create: blocksData(input) } },
      select: { id: true },
    });
    return r;
  }

  /** Reemplaza la rutina completa. Sirve para plantillas y para la copia de un socio. */
  async replace(gym: GymContext, id: string, input: RoutineInput) {
    await this.mustOwnRoutine(gym, id);
    await this.assertExercises(gym, input);
    const meta = routineMeta(input);
    await this.prisma.$transaction([
      this.prisma.gymRoutineBlock.deleteMany({ where: { routineId: id } }),
      this.prisma.gymRoutine.update({
        where: { id },
        data: { name: meta.name, ...(meta.focus && { focus: meta.focus, level: meta.level }), ...(input.branchId !== undefined && { branchId: await this.branchOrNull(gym, input.branchId) }), blocks: { create: blocksData(input) } },
      }),
    ]);
    // Si es la rutina personal de alguien (no la plantilla), lo que ajustó el gym le llega a su app.
    const assigned = await this.prisma.gymRoutineAssignment.findMany({ where: { gymId: gym.gymId, routineId: id, endedAt: null }, select: { id: true } });
    for (const a of assigned) await this.join.resyncAssignment(gym.gymId, a.id).catch(() => undefined);
    return { id };
  }

  async duplicate(gym: GymContext, id: string) {
    const src = await this.get(gym, id);
    return this.prisma.gymRoutine.create({
      data: {
        gymId: gym.gymId,
        name: `${src.name} (copia)`,
        focus: src.focus,
        level: src.level,
        isTemplate: true,
        branchId: src.branchId,
        blocks: { create: blocksData(src) },
      },
      select: { id: true },
    });
  }

  async archive(gym: GymContext, id: string) {
    const r = await this.mustOwnRoutine(gym, id);
    await this.prisma.gymRoutine.update({ where: { id }, data: { archivedAt: new Date() } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'routine.archive', { name: r.name, routineId: id });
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
   * Asigna la plantilla a uno o varios clientes. A cada uno le queda una COPIA propia
   * (isTemplate=false, con `sourceId` = la plantilla) y sigue teniendo sus otras rutinas.
   * Si alguien ya tiene copia de esta misma plantilla, se avisa (409) y solo se repite
   * con `confirmDuplicates`.
   */
  async assign(gym: GymContext, templateId: string, memberIds: string[], opts: { startDate?: string; confirmDuplicates?: boolean } = {}) {
    const tpl = await this.get(gym, templateId);
    const ids = [...new Set(memberIds)];
    const startDate = opts.startDate ?? gym.today;
    if (!isDayKey(startDate)) throw new BadRequestException('Fecha de inicio inválida');
    const members = await this.prisma.gymMember.findMany({
      where: { id: { in: ids }, gymId: gym.gymId, deletedAt: null },
      select: { id: true, fullName: true },
    });
    if (members.length !== ids.length) throw new NotFoundException('Algún cliente no existe');

    const already = await this.prisma.gymRoutineAssignment.findMany({
      where: { gymId: gym.gymId, memberId: { in: ids }, endedAt: null, routine: { sourceId: tpl.id } },
      select: { memberId: true },
    });
    if (already.length > 0 && !opts.confirmDuplicates) {
      const dup = new Set(already.map((a) => a.memberId));
      const names = members.filter((m) => dup.has(m.id)).map((m) => m.fullName);
      // El filtro global solo deja pasar `message` y `code`, así que los nombres van en el mensaje.
      throw new ConflictException({
        code: 'already-assigned',
        message: `${names.join(', ')} ${names.length === 1 ? 'ya tiene' : 'ya tienen'} esta rutina.`,
      });
    }

    const created: string[] = [];
    await this.prisma.$transaction(async (tx) => {
      for (const m of members) {
        const copy = await tx.gymRoutine.create({
          data: {
            gymId: gym.gymId,
            name: tpl.name,
            focus: tpl.focus,
            level: tpl.level,
            isTemplate: false,
            sourceId: tpl.id,
            blocks: { create: blocksData(tpl) },
          },
          select: { id: true },
        });
        const a = await tx.gymRoutineAssignment.create({
          data: { gymId: gym.gymId, memberId: m.id, routineId: copy.id, assignedByEmail: gym.email, startDate },
          select: { id: true },
        });
        created.push(a.id);
      }
    });
    // A quien ya tiene la app y pidió las rutinas del gym, le llegan solo las nuevas.
    await this.join.syncToApp(gym.gymId, ids, created).catch(() => undefined);
    return { assigned: members.length };
  }

  /** Todas las rutinas activas del cliente, la más reciente primero. */
  async memberRoutines(gym: GymContext, memberId: string) {
    const rows = await this.prisma.gymRoutineAssignment.findMany({
      where: { gymId: gym.gymId, memberId, endedAt: null, member: { deletedAt: null } },
      orderBy: { assignedAt: 'desc' },
      include: { routine: { include: routineInclude } },
    });
    return rows.map((a) => ({ id: a.id, assignedAt: a.assignedAt, startDate: a.startDate, assignedBy: a.assignedByEmail, routine: toDto(a.routine) }));
  }

  /** Quita una rutina del cliente (`assignmentId`) o, sin él, todas las que tenga. */
  async unassign(gym: GymContext, memberId: string, assignmentId?: string) {
    const toEnd = await this.prisma.gymRoutineAssignment.findMany({
      where: { gymId: gym.gymId, memberId, endedAt: null, ...(assignmentId && { id: assignmentId }) },
      select: { id: true },
    });
    await this.prisma.gymRoutineAssignment.updateMany({
      where: { gymId: gym.gymId, memberId, endedAt: null, ...(assignmentId && { id: assignmentId }) },
      data: { endedAt: new Date() },
    });
    await this.join.removeFromApp(toEnd.map((a) => a.id)).catch(() => undefined);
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
      select: { id: true, name: true },
    });
    if (!r) throw new NotFoundException('Rutina no encontrada');
    return r;
  }

  private async mustOwnExercise(gym: GymContext, id: string, deleted: boolean) {
    const e = await this.prisma.gymExercise.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: deleted ? { not: null } : null },
      select: { id: true, name: true },
    });
    if (!e) throw new NotFoundException('Ejercicio no encontrado');
    return e;
  }
}

/**
 * Estructura fija: rutina → día → ejercicios (planos). Con enfoque y nivel, el nombre
 * se genera y cada día aparece una sola vez; no existe forma de anidar bloques.
 */
function routineMeta(input: RoutineInput) {
  const { focus, level } = input;
  if (!focus && !level) return { name: input.name.trim(), focus: null, level: null };
  if (!focus || !level || !FOCUS_LABEL[focus] || !LEVEL_LABEL[level]) throw new BadRequestException('Elija el enfoque y el nivel de la rutina');
  const days = input.blocks.flatMap((b) => b.days ?? []);
  if (input.blocks.some((b) => (b.days?.length ?? 0) !== 1) || new Set(days).size !== days.length) {
    throw new BadRequestException('Cada día de la rutina va una sola vez, con sus ejercicios');
  }
  return { name: `${FOCUS_LABEL[focus]} — ${LEVEL_LABEL[level]}`, focus, level };
}

const parseDays = (v: string | null): number[] => (v ? v.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6) : []);

function blocksData(input: RoutineInput) {
  return input.blocks.map((b, bi) => ({
    name: (b.name ?? '').trim(),
    days: b.days?.length ? [...new Set(b.days.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort().join(',') || null : null,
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
    focus: r.focus,
    level: r.level,
    isTemplate: r.isTemplate,
    branchId: r.branchId,
    updatedAt: r.updatedAt,
    blocks: r.blocks.map((b) => ({
      id: b.id,
      name: b.name,
      days: parseDays(b.days),
      exercises: b.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        name: e.exercise.name,
        muscleGroup: e.exercise.muscleGroup,
        mediaUrl: e.exercise.mediaUrl,
        youtubeUrl: e.exercise.youtubeUrl,
        sets: e.sets,
        reps: e.reps,
        restSec: e.restSec,
        note: e.note,
      })),
    })),
  };
}
