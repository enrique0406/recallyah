import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { DEFAULT_FIELDS, normalizeFields, validateAnswers, type ClassAnswers, type ClassFields } from '../domain/class-fields';
import { classWhen } from '../domain/class-text';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { GymClassPushService } from './gym-class-push.service';

// Clases del gimnasio (Oscar, 17 oct): el gym publica, la app recibe y la persona
// responde (me apunto / no puedo) con los datos que ESE gym decidió pedir.

export interface ClassInput {
  title: string;
  description?: string | null;
  instructor?: string | null;
  location?: string | null;
  startsAt: string;
  durationMin: number;
  capacity?: number | null;
  audience: 'all' | 'selected';
  /** Sede de la clase; null = todas. Sin esta clave no se cambia. */
  branchId?: string | null;
  /** Rutina (plantilla) de la clase; null = ninguna. Sin esta clave no se cambia. */
  routineId?: string | null;
  memberIds?: string[];
  fields?: unknown;
}

const MAX_RESPONSES_LIST = 500;

@Injectable()
export class GymClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: GymClassPushService,
  ) {}

  // ── Datos que pide el gym ──────────────────────────────────────────────────

  async getConfig(gym: GymContext): Promise<ClassFields> {
    const c = await this.prisma.gymClassConfig.findUnique({ where: { gymId: gym.gymId } });
    return c ? normalizeFields(c.fields) : DEFAULT_FIELDS;
  }

  async saveConfig(gym: GymContext, raw: unknown): Promise<ClassFields> {
    const fields = normalizeFields(raw);
    await this.prisma.gymClassConfig.upsert({
      where: { gymId: gym.gymId },
      create: { gymId: gym.gymId, fields: fields as unknown as Prisma.InputJsonValue },
      update: { fields: fields as unknown as Prisma.InputJsonValue },
    });
    return fields;
  }

  private async effectiveFields(gymId: string, own: unknown): Promise<ClassFields> {
    if (own) return normalizeFields(own);
    const c = await this.prisma.gymClassConfig.findUnique({ where: { gymId } });
    return c ? normalizeFields(c.fields) : DEFAULT_FIELDS;
  }

  // ── Panel: listado y detalle ───────────────────────────────────────────────

  /** Sede válida de este gimnasio, o null (= todas las sedes). */
  private async branchOrNull(gym: GymContext, id?: string | null) {
    if (!id) return null;
    const ok = await this.prisma.gymBranch.count({ where: { id, gymId: gym.gymId } });
    if (!ok) throw new BadRequestException('Esa sede no existe.');
    return id;
  }

  /** Rutina válida de este gimnasio (plantilla, sin archivar), o null. */
  private async routineOrNull(gym: GymContext, id?: string | null) {
    if (!id) return null;
    const ok = await this.prisma.gymRoutine.count({ where: { id, gymId: gym.gymId, isTemplate: true, archivedAt: null } });
    if (!ok) throw new BadRequestException('Esa rutina no existe.');
    return id;
  }

  /** Con `range` (calendario) trae todas las del rango; si no, las próximas o las pasadas. */
  async list(gym: GymContext, scope: 'upcoming' | 'past', branchId?: string, range?: { from: Date; to: Date }) {
    const now = new Date();
    const startsAt = range ? { gte: range.from, lt: range.to } : scope === 'upcoming' ? { gte: new Date(now.getTime() - 3600_000) } : { lt: new Date(now.getTime() - 3600_000) };
    const rows = await this.prisma.gymClass.findMany({
      where: { gymId: gym.gymId, ...(branchId && { OR: [{ branchId: null }, { branchId }] }), startsAt },
      orderBy: { startsAt: range || scope === 'upcoming' ? 'asc' : 'desc' },
      take: range ? 400 : 100,
      include: { _count: { select: { recipients: true } } },
    });
    const stats = await this.statsFor(rows.map((r) => r.id), gym.gymId);
    return rows.map((c) => ({ ...this.toDto(c), ...stats.get(c.id)!, recipients: c._count.recipients }));
  }

  async get(gym: GymContext, id: string) {
    const c = await this.mustOwn(gym, id);
    const recips = await this.prisma.gymClassRecipient.findMany({ where: { classId: id }, select: { memberId: true } });
    const stats = await this.statsFor([id], gym.gymId);
    return { ...this.toDto(c), ...stats.get(id)!, recipients: recips.length, memberIds: recips.map((r) => r.memberId), fields: await this.effectiveFields(gym.gymId, c.fields) };
  }

  /** Socios con correo, para elegir persona por persona. `hasApp` = ya tiene cuenta. */
  async audience(gym: GymContext) {
    const members = await this.prisma.gymMember.findMany({
      where: { gymId: gym.gymId, deletedAt: null, OR: [{ leaveDate: null }, { leaveDate: { gte: gym.today } }] },
      orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, email: true, phone: true },
    });
    const users = await this.prisma.user.findMany({ where: { email: { in: members.map((m) => m.email) } }, select: { email: true } });
    const withApp = new Set(users.map((u) => u.email.toLowerCase()));
    return members.map((m) => ({ ...m, hasApp: withApp.has(m.email.toLowerCase()) }));
  }

  // ── Panel: crear / editar / publicar ───────────────────────────────────────

  async create(gym: GymContext, input: ClassInput, publish: boolean) {
    const data = this.parse(input);
    const memberIds = await this.resolveMembers(gym, input);
    const c = await this.prisma.gymClass.create({
      data: { ...data, gymId: gym.gymId, branchId: await this.branchOrNull(gym, input.branchId), routineId: await this.routineOrNull(gym, input.routineId), createdByEmail: gym.email, fields: input.fields ? (normalizeFields(input.fields) as unknown as Prisma.InputJsonValue) : Prisma.JsonNull },
    });
    await this.setRecipients(c.id, memberIds);
    if (publish) await this.doPublish(gym, c.id);
    return { id: c.id };
  }

  async update(gym: GymContext, id: string, input: ClassInput) {
    const c = await this.mustOwn(gym, id);
    if (c.status === 'cancelled') throw new ConflictException({ code: 'cancelled', message: 'La clase está cancelada.' });
    const data = this.parse(input);
    const memberIds = await this.resolveMembers(gym, input);
    const changed = c.startsAt.getTime() !== data.startsAt.getTime() || (c.location ?? null) !== data.location || c.title !== data.title;
    await this.prisma.gymClass.update({
      where: { id },
      data: { ...data, ...(input.branchId !== undefined && { branchId: await this.branchOrNull(gym, input.branchId) }), ...(input.routineId !== undefined && { routineId: await this.routineOrNull(gym, input.routineId) }), fields: input.fields ? (normalizeFields(input.fields) as unknown as Prisma.InputJsonValue) : Prisma.JsonNull },
    });
    if (c.status === 'draft') await this.setRecipients(id, memberIds);
    if (c.status === 'published' && changed) {
      const w = classWhen(data.startsAt, gym.timezone);
      await this.notifyAudience(gym, id, ['going', 'none'], `${data.title} cambió: ahora es ${w.full}${data.location ? ` en ${data.location}` : ''}. Confirme si sigue yendo.`);
    }
    return { ok: true };
  }

  async publish(gym: GymContext, id: string) {
    const c = await this.mustOwn(gym, id);
    if (c.status !== 'draft') throw new ConflictException({ code: 'not-draft', message: 'La clase ya está publicada.' });
    await this.doPublish(gym, id);
    return { ok: true };
  }

  async cancel(gym: GymContext, id: string) {
    const c = await this.mustOwn(gym, id);
    if (c.status === 'cancelled') return { ok: true };
    await this.prisma.gymClass.update({ where: { id }, data: { status: 'cancelled' } });
    if (c.status === 'published') await this.notifyAudience(gym, id, ['going', 'none'], `Se canceló la clase ${c.title} del ${classWhen(c.startsAt, gym.timezone).date}.`);
    return { ok: true };
  }

  async remove(gym: GymContext, id: string) {
    const c = await this.mustOwn(gym, id);
    if (c.status !== 'draft') throw new ConflictException({ code: 'not-draft', message: 'Solo se borran borradores. Una clase publicada se cancela.' });
    await this.prisma.gymClass.delete({ where: { id } });
    return { ok: true };
  }

  /** Recordatorio manual a quien aún no respondió. */
  async remind(gym: GymContext, id: string) {
    const c = await this.mustOwn(gym, id);
    if (c.status !== 'published') throw new ConflictException({ code: 'not-published', message: 'La clase no está publicada.' });
    const w = classWhen(c.startsAt, gym.timezone);
    const n = await this.notifyAudience(gym, id, ['none'], `${c.title}, ${w.full}. ¿Va a asistir? Responda en la app.`);
    return { sent: n };
  }

  // ── Panel: respuestas ──────────────────────────────────────────────────────

  async responses(gym: GymContext, id: string, status: 'going' | 'declined' | 'pending') {
    const c = await this.mustOwn(gym, id);
    const fields = await this.effectiveFields(gym.gymId, c.fields);
    const recips = await this.prisma.gymClassRecipient.findMany({ where: { classId: id }, select: { memberId: true } });
    const members = await this.prisma.gymMember.findMany({ where: { id: { in: recips.map((r) => r.memberId) } }, select: { id: true, fullName: true, email: true, phone: true } });
    const users = await this.prisma.user.findMany({ where: { email: { in: members.map((m) => m.email) } }, select: { id: true, email: true } });
    const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));
    const resp = await this.prisma.gymClassResponse.findMany({ where: { classId: id }, take: MAX_RESPONSES_LIST });
    const respByUser = new Map(resp.map((r) => [r.userId, r]));

    const rows = members.map((m) => {
      const uid = userByEmail.get(m.email.toLowerCase());
      const r = uid ? respByUser.get(uid) : undefined;
      return {
        memberId: m.id,
        name: m.fullName,
        email: m.email,
        memberPhone: m.phone,
        hasApp: !!uid,
        status: (r?.status ?? 'pending') as 'going' | 'declined' | 'pending',
        answers: (r?.answers ?? {}) as ClassAnswers,
        companion: r?.companion ?? false,
        respondedAt: r?.updatedAt ?? null,
      };
    });
    return { fields, rows: rows.filter((r) => r.status === status).sort((a, b) => a.name.localeCompare(b.name)) };
  }

  // ── App: la persona ────────────────────────────────────────────────────────

  /** Clases publicadas para esta persona (por el correo de su cuenta). */
  async forUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) throw new NotFoundException();
    const members = await this.prisma.gymMember.findMany({ where: { email: user.email.trim().toLowerCase(), deletedAt: null }, select: { id: true } });
    if (members.length === 0) return { classes: [], pending: 0, prefill: {} };
    const now = new Date();
    const rows = await this.prisma.gymClass.findMany({
      where: {
        status: 'published',
        startsAt: { gte: new Date(now.getTime() - 3600_000) },
        gym: { disabledAt: null },
        recipients: { some: { memberId: { in: members.map((m) => m.id) } } },
      },
      orderBy: { startsAt: 'asc' },
      take: 60,
      include: { gym: { select: { name: true, timezone: true } }, responses: { where: { userId } } },
    });
    const stats = await this.statsFor(rows.map((r) => r.id), null);
    // Rutina de cada clase (si tiene), aplanada: nombre y lista de ejercicios.
    const routineIds = [...new Set(rows.map((r) => r.routineId).filter((x): x is string => !!x))];
    const routines = routineIds.length
      ? await this.prisma.gymRoutine.findMany({
          where: { id: { in: routineIds }, archivedAt: null },
          select: { id: true, name: true, blocks: { orderBy: { order: 'asc' }, select: { exercises: { orderBy: { order: 'asc' }, select: { sets: true, reps: true, restSec: true, note: true, exercise: { select: { name: true } } } } } } },
        })
      : [];
    const routineById = new Map(
      routines.map((r) => [r.id, { name: r.name, exercises: r.blocks.flatMap((b) => b.exercises.map((e) => ({ name: e.exercise.name, sets: e.sets, reps: e.reps, restSec: e.restSec, note: e.note }))) }]),
    );
    const classes = [];
    for (const c of rows) {
      const mine = c.responses[0];
      const fields = await this.effectiveFields(c.gymId, c.fields);
      const st = stats.get(c.id)!;
      classes.push({
        ...this.toDto(c),
        gym: c.gym.name,
        routine: (c.routineId && routineById.get(c.routineId)) || null,
        fields,
        seatsTaken: st.seats,
        full: c.capacity != null && st.seats >= c.capacity && mine?.status !== 'going',
        response: mine ? { status: mine.status, answers: mine.answers ?? {}, companion: mine.companion, reminderMin: mine.reminderMin } : null,
      });
    }
    const last = await this.prisma.gymClassResponse.findFirst({ where: { userId, status: 'going' }, orderBy: { updatedAt: 'desc' }, select: { answers: true } });
    const a = (last?.answers ?? {}) as ClassAnswers;
    return { classes, pending: classes.filter((c) => !c.response).length, prefill: { cedula: a.cedula, telefono: a.telefono } };
  }

  async respond(userId: string, classId: string, body: { status: 'going' | 'declined'; answers?: unknown; companion?: boolean; reminderMin?: number | null }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) throw new NotFoundException();
    const c = await this.prisma.gymClass.findFirst({
      where: { id: classId, status: 'published', gym: { disabledAt: null } },
      include: { gym: { select: { timezone: true } } },
    });
    if (!c) throw new NotFoundException({ code: 'class-not-found', message: 'La clase ya no está disponible.' });
    const members = await this.prisma.gymMember.findMany({ where: { email: user.email.trim().toLowerCase(), gymId: c.gymId, deletedAt: null }, select: { id: true } });
    const allowed = await this.prisma.gymClassRecipient.count({ where: { classId, memberId: { in: members.map((m) => m.id) } } });
    if (allowed === 0) throw new NotFoundException({ code: 'class-not-found', message: 'La clase ya no está disponible.' });
    if (c.startsAt.getTime() < Date.now() - 3600_000) throw new ConflictException({ code: 'class-over', message: 'La clase ya terminó.' });

    const prev = await this.prisma.gymClassResponse.findUnique({ where: { classId_userId: { classId, userId } } });
    let answers: ClassAnswers = {};
    let companion = false;
    let reminderMin: number | null = null;

    if (body.status === 'going') {
      const fields = await this.effectiveFields(c.gymId, c.fields);
      const v = validateAnswers(fields, body.answers);
      if ('missing' in v) throw new BadRequestException({ code: 'missing-field', message: `Falta un dato obligatorio: ${v.missing}.`, field: v.missing });
      answers = v.answers;
      companion = fields.acompanante && body.companion === true;
      reminderMin = body.reminderMin != null && [30, 60, 1440].includes(body.reminderMin) ? body.reminderMin : null;
      if (c.capacity != null) {
        const taken = (await this.statsFor([classId], null)).get(classId)!.seats;
        const mine = prev?.status === 'going' ? 1 + (prev.companion ? 1 : 0) : 0;
        if (taken - mine + 1 + (companion ? 1 : 0) > c.capacity) throw new ConflictException({ code: 'full', message: 'Ya no quedan cupos.' });
      }
    }

    await this.prisma.gymClassResponse.upsert({
      where: { classId_userId: { classId, userId } },
      create: { classId, userId, status: body.status, answers: answers as Prisma.InputJsonValue, companion, reminderMin },
      update: { status: body.status, answers: answers as Prisma.InputJsonValue, companion, reminderMin, remindedAt: null },
    });
    return { ok: true, status: body.status };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private async mustOwn(gym: GymContext, id: string) {
    const c = await this.prisma.gymClass.findFirst({ where: { id, gymId: gym.gymId } });
    if (!c) throw new NotFoundException({ code: 'class-not-found', message: 'La clase no existe.' });
    return c;
  }

  private parse(i: ClassInput) {
    const startsAt = new Date(i.startsAt);
    if (Number.isNaN(startsAt.getTime())) throw new BadRequestException('Fecha inválida.');
    const title = i.title?.trim();
    if (!title) throw new BadRequestException('Falta el nombre de la clase.');
    return {
      title: title.slice(0, 120),
      description: i.description?.trim().slice(0, 1000) || null,
      instructor: i.instructor?.trim().slice(0, 120) || null,
      location: i.location?.trim().slice(0, 120) || null,
      startsAt,
      durationMin: Math.min(480, Math.max(5, Math.round(i.durationMin || 60))),
      capacity: i.capacity && i.capacity > 0 ? Math.min(2000, Math.round(i.capacity)) : null,
      audience: i.audience === 'selected' ? 'selected' : 'all',
    };
  }

  /** Socios a los que se envía: todos los activos o los elegidos (del mismo gym). */
  private async resolveMembers(gym: GymContext, i: ClassInput): Promise<string[]> {
    const active: Prisma.GymMemberWhereInput = { gymId: gym.gymId, deletedAt: null, OR: [{ leaveDate: null }, { leaveDate: { gte: gym.today } }] };
    if (i.audience === 'selected') {
      const ids = [...new Set(i.memberIds ?? [])];
      if (ids.length === 0) throw new BadRequestException('Elija al menos una persona.');
      const found = await this.prisma.gymMember.findMany({ where: { ...active, id: { in: ids } }, select: { id: true } });
      if (found.length !== ids.length) throw new NotFoundException('Alguna persona ya no es cliente activo.');
      return ids;
    }
    return (await this.prisma.gymMember.findMany({ where: active, select: { id: true } })).map((m) => m.id);
  }

  private async setRecipients(classId: string, memberIds: string[]) {
    await this.prisma.$transaction([
      this.prisma.gymClassRecipient.deleteMany({ where: { classId } }),
      this.prisma.gymClassRecipient.createMany({ data: memberIds.map((memberId) => ({ classId, memberId })) }),
    ]);
  }

  private async doPublish(gym: GymContext, id: string) {
    const c = await this.prisma.gymClass.update({ where: { id }, data: { status: 'published', publishedAt: new Date() } });
    const w = classWhen(c.startsAt, gym.timezone);
    const spots = c.capacity ? ` Quedan ${c.capacity} cupos.` : '';
    await this.notifyAudience(gym, id, ['none', 'going', 'declined'], `Nueva clase: ${c.title}, ${w.full}${c.instructor ? ` con ${c.instructor}` : ''}.${spots}`);
  }

  /** Push a la parte de la audiencia que está en uno de esos estados. Devuelve cuántos recibieron. */
  private async notifyAudience(gym: GymContext, classId: string, states: Array<'going' | 'declined' | 'none'>, body: string): Promise<number> {
    const g = await this.prisma.gym.findUnique({ where: { id: gym.gymId }, select: { name: true } });
    const recips = await this.prisma.gymClassRecipient.findMany({ where: { classId }, select: { memberId: true } });
    const members = await this.prisma.gymMember.findMany({ where: { id: { in: recips.map((r) => r.memberId) } }, select: { email: true } });
    const users = await this.prisma.user.findMany({ where: { email: { in: members.map((m) => m.email) } }, select: { id: true } });
    const resp = await this.prisma.gymClassResponse.findMany({ where: { classId, userId: { in: users.map((u) => u.id) } }, select: { userId: true, status: true } });
    const state = new Map(resp.map((r) => [r.userId, r.status as 'going' | 'declined']));
    const targets = users.filter((u) => states.includes(state.get(u.id) ?? 'none')).map((u) => u.id);
    return this.push.sendToUsers(targets, { title: g?.name ?? 'Gimnasio', body, classId });
  }

  private async statsFor(ids: string[], gymId: string | null) {
    const out = new Map<string, { going: number; declined: number; seats: number; pending: number }>();
    for (const id of ids) out.set(id, { going: 0, declined: 0, seats: 0, pending: 0 });
    if (ids.length === 0) return out;
    const resp = await this.prisma.gymClassResponse.findMany({ where: { classId: { in: ids } }, select: { classId: true, status: true, companion: true } });
    for (const r of resp) {
      const s = out.get(r.classId)!;
      if (r.status === 'going') {
        s.going++;
        s.seats += 1 + (r.companion ? 1 : 0);
      } else s.declined++;
    }
    if (gymId) {
      // "Sin responder" = socios con app a los que se envió y aún no contestan.
      for (const id of ids) {
        const recips = await this.prisma.gymClassRecipient.findMany({ where: { classId: id }, select: { memberId: true } });
        const members = await this.prisma.gymMember.findMany({ where: { id: { in: recips.map((r) => r.memberId) } }, select: { email: true } });
        const withApp = await this.prisma.user.count({ where: { email: { in: members.map((m) => m.email) } } });
        const s = out.get(id)!;
        s.pending = Math.max(0, withApp - s.going - s.declined);
      }
    }
    return out;
  }

  private toDto(c: { id: string; branchId: string | null; routineId: string | null; title: string; description: string | null; instructor: string | null; location: string | null; startsAt: Date; durationMin: number; capacity: number | null; audience: string; status: string; publishedAt: Date | null }) {
    return {
      id: c.id,
      branchId: c.branchId,
      routineId: c.routineId,
      title: c.title,
      description: c.description,
      instructor: c.instructor,
      location: c.location,
      startsAt: c.startsAt.toISOString(),
      durationMin: c.durationMin,
      capacity: c.capacity,
      audience: c.audience,
      status: c.status,
      publishedAt: c.publishedAt?.toISOString() ?? null,
    };
  }
}
