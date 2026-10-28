import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { GymAuditService } from './gym-audit.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import {
  addDays,
  addMonths,
  canDeleteMember,
  canUndoPayment,
  dueAfterPlan,
  endOfMonth,
  monthlyEquivalent,
  isActiveMember,
  isDayKey,
  nextDueDate,
  paymentStatus,
  type PaymentStatus,
} from '../domain/membership';

export type MemberFilter = 'all' | 'ok' | 'soon' | 'overdue' | 'noroutine' | 'left' | 'review';

/** Correo de relleno para quien entró por Excel sin correo válido (.invalid nunca existe). */
const NO_EMAIL_SUFFIX = '@sin-correo.invalid';
const realEmail = (email: string) => (email.endsWith(NO_EMAIL_SUFFIX) ? '' : email);

export interface MemberInput {
  fullName: string;
  email: string;
  phone?: string | null;
  birthDate?: string | null;
  idNumber?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  branchId?: string | null;
  planId?: string | null;
  startDate: string;
  dueDate: string;
  notes?: string | null;
  inbody?: boolean;
  inbodyEveryWeeks?: number | null;
  goal?: string | null;
  heightCm?: number | null;
  firstMeasurement?: { weightKg?: number | null; bodyFatPct?: number | null; muscleMassKg?: number | null; visceralFat?: number | null };
}

/** Una fila del Excel, ya con los encabezados normalizados. */
export interface ImportRow {
  fullName: string;
  email: string;
  phone?: string | null;
  idNumber?: string | null;
  plan?: string | null;
  branch?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  notes?: string | null;
}

export const MAX_IMPORT_ROWS = 1000;

const memberRowSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  reviewNotes: true,
  dueDate: true,
  leaveDate: true,
  deletedAt: true,
  createdAt: true,
  plan: { select: { id: true, name: true, price: true, duration: true, kind: true } },
  branch: { select: { id: true, name: true } },
  assignments: {
    where: { endedAt: null },
    orderBy: { assignedAt: 'desc' },
    select: { routine: { select: { id: true, name: true } } },
    take: 1,
  },
} satisfies Prisma.GymMemberSelect;

type MemberRowRecord = Prisma.GymMemberGetPayload<{ select: typeof memberRowSelect }>;

@Injectable()
export class GymMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: GymAuditService,
  ) {}

  // ── Lectura ────────────────────────────────────────────────────────────────

  async home(gym: GymContext, branchId?: string) {
    const rows = await this.loadRows(gym, branchId);
    // "Por revisar" (datos incompletos) NO cuenta como cliente activo: ni en el total,
    // ni en cobros, ni para el plan. Solo cuenta cuando se confirma.
    const live = rows.filter((r) => r.active);
    const active = live.filter((r) => !r.reviewNotes);
    const toCollect = active.filter((r) => r.status !== 'ok').reduce((sum, r) => sum + (r.plan?.price ?? 0), 0);
    const expectedIncome = active.reduce((sum, r) => sum + (r.plan ? monthlyEquivalent(r.plan.price, r.plan.duration) : 0), 0);
    // Pagos del mes en curso (sin los deshechos): cuántos y cuánto se cobró.
    const monthStart = new Date(`${gym.today.slice(0, 7)}-01T00:00:00`);
    const payments = await this.prisma.gymPayment.findMany({
      where: { gymId: gym.gymId, undoneAt: null, createdAt: { gte: monthStart }, ...(branchId && { memberId: { in: rows.map((r) => r.id) } }) },
      select: { memberId: true, amount: true },
    });
    const paidThisMonth = new Set(payments.map((p) => p.memberId)).size;
    const income = payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);
    return {
      today: gym.today,
      total: active.length,
      ok: active.filter((r) => r.status === 'ok').length,
      soon: active.filter((r) => r.status === 'soon').length,
      overdue: active.filter((r) => r.status === 'overdue').length,
      withoutRoutine: active.filter((r) => !r.routine).length,
      toReview: live.filter((r) => r.reviewNotes).length,
      withRoutine: active.filter((r) => r.routine).length,
      totalAll: rows.length,
      paidThisMonth,
      avgIncome: active.length ? Math.round(income / active.length) : 0,
      toCollect,
      expectedIncome,
      reminderDays: gym.reminderDays,
    };
  }

  async list(gym: GymContext, filter: MemberFilter = 'all', q?: string, branchId?: string) {
    let rows = await this.loadRows(gym, branchId);
    rows = filter === 'left' ? rows.filter((r) => !r.active) : rows.filter((r) => r.active);
    if (filter === 'review') {
      // Solo esta pestaña muestra los "por revisar".
      rows = rows.filter((r) => r.reviewNotes);
    } else if (filter !== 'left') {
      // En las demás pestañas de activos, los "por revisar" NO aparecen (no son clientes activos aún).
      rows = rows.filter((r) => !r.reviewNotes);
      if (filter === 'ok' || filter === 'soon' || filter === 'overdue') {
        rows = rows.filter((r) => r.status === filter);
      } else if (filter === 'noroutine') {
        rows = rows.filter((r) => !r.routine);
      }
    }
    const needle = normalize(q ?? '');
    if (needle) {
      rows = rows.filter(
        (r) => normalize(r.fullName).includes(needle) || r.email.includes(needle) || (r.phone ?? '').includes(needle),
      );
    }
    // Vencidos primero (lo urgente arriba), después por vencimiento, después nombre.
    const weight: Record<PaymentStatus, number> = { overdue: 0, soon: 1, ok: 2 };
    rows.sort(
      (a, b) =>
        weight[a.status] - weight[b.status] ||
        a.dueDate.localeCompare(b.dueDate) ||
        a.fullName.localeCompare(b.fullName, 'es'),
    );
    return rows;
  }

  async detail(gym: GymContext, id: string) {
    const m = await this.prisma.gymMember.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: null },
      include: {
        payments: { where: { undoneAt: null }, orderBy: { createdAt: 'desc' }, take: 24 },
        plan: { select: { id: true, name: true, price: true, duration: true, kind: true } },
        branch: { select: { id: true, name: true } },
        assignments: {
          where: { endedAt: null },
          orderBy: { assignedAt: 'desc' },
          take: 1,
          include: { routine: { select: { id: true, name: true } } },
        },
      },
    });
    if (!m) throw new NotFoundException('Cliente no encontrado');
    const usesApp = (await this.appUsers([m.email])).has(m.email);
    // Integrantes del mismo plan (pareja / familiar): los otros socios del grupo.
    const group = m.groupId
      ? (
          await this.prisma.gymMember.findMany({
            where: { gymId: gym.gymId, groupId: m.groupId, deletedAt: null, id: { not: m.id } },
            select: { id: true, fullName: true, plan: { select: { name: true } } },
            orderBy: { fullName: 'asc' },
          })
        ).map((g) => ({ id: g.id, fullName: g.fullName, planName: g.plan?.name ?? null }))
      : [];
    return {
      id: m.id,
      fullName: m.fullName,
      email: realEmail(m.email),
      reviewNotes: m.reviewNotes,
      phone: m.phone,
      birthDate: m.birthDate,
      idNumber: m.idNumber,
      emergencyName: m.emergencyName,
      emergencyPhone: m.emergencyPhone,
      startDate: m.startDate,
      dueDate: m.dueDate,
      notes: m.notes,
      inbody: m.inbody,
      inbodyEveryWeeks: m.inbodyEveryWeeks,
      goal: m.goal,
      heightCm: m.heightCm,
      leaveDate: m.leaveDate,
      createdAt: m.createdAt,
      branchId: m.branchId,
      planId: m.planId,
      plan: m.plan,
      group,
      branch: m.branch,
      status: paymentStatus(m.dueDate, gym.today, gym.reminderDays),
      active: isActiveMember(m, gym.today),
      canDelete: canDeleteMember(m, gym.today),
      usesApp,
      routine: m.assignments[0]?.routine ?? null,
      payments: m.payments.map((p) => ({
        id: p.id,
        paidAt: p.createdAt,
        prevDueDate: p.prevDueDate,
        newDueDate: p.newDueDate,
        amount: p.amount,
        method: p.method,
        by: p.createdByEmail,
      })),
    };
  }

  // ── Grupo de un plan compartido (pareja / familiar) ─────────────────────────

  private async mustOwnMember(gym: GymContext, id: string) {
    const m = await this.prisma.gymMember.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: null },
      select: { id: true, fullName: true, groupId: true, planId: true, plan: { select: { kind: true } } },
    });
    if (!m) throw new NotFoundException('Cliente no encontrado');
    return m;
  }

  /**
   * Enlaza a otro socio como integrante del plan en pareja / familiar de este.
   * El plan del grupo manda: al integrante se le cambia su plan al del titular
   * (los duos / familiares van por encima de un plan individual).
   */
  async linkGroupMember(gym: GymContext, id: string, otherId: string) {
    if (id === otherId) throw new BadRequestException('Es el mismo cliente.');
    const m = await this.mustOwnMember(gym, id);
    const kind = m.plan?.kind ?? 'individual';
    if (kind !== 'pareja' && kind !== 'familiar') throw new BadRequestException('El plan de este cliente no es en pareja ni familiar.');
    if (!m.planId) throw new BadRequestException('Primero asígnele el plan en pareja o familiar a este cliente.');
    const other = await this.mustOwnMember(gym, otherId);

    // El grupo es el de este socio; si no tenía, se crea uno.
    const groupId = m.groupId ?? randomUUID();
    if (other.groupId && other.groupId !== groupId) throw new BadRequestException('Ese cliente ya es integrante de otro plan.');

    // "Pareja" = 2 personas como máximo (el titular + 1).
    if (kind === 'pareja') {
      const count = await this.prisma.gymMember.count({ where: { gymId: gym.gymId, groupId, deletedAt: null } });
      const already = m.groupId ? count : 1; // sin grupo aún, cuenta el titular
      if (already >= 2) throw new BadRequestException('Un plan en pareja admite solo dos personas.');
    }

    // El titular solo entra al grupo; al integrante se le cambia el plan al del grupo.
    await this.prisma.gymMember.update({ where: { id }, data: { groupId } });
    await this.prisma.gymMember.update({ where: { id: otherId }, data: { groupId, planId: m.planId } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'member.group.link', { member: m.fullName, added: other.fullName });
    return { ok: true as const };
  }

  /** Saca a un integrante del grupo. Si queda uno solo, también se desagrupa. */
  async unlinkGroupMember(gym: GymContext, id: string, otherId: string) {
    const m = await this.mustOwnMember(gym, id);
    await this.mustOwnMember(gym, otherId);
    if (!m.groupId) return { ok: true as const };
    await this.prisma.gymMember.updateMany({ where: { id: otherId, gymId: gym.gymId, groupId: m.groupId }, data: { groupId: null } });
    const left = await this.prisma.gymMember.findMany({ where: { gymId: gym.gymId, groupId: m.groupId, deletedAt: null }, select: { id: true } });
    if (left.length <= 1) {
      await this.prisma.gymMember.updateMany({ where: { gymId: gym.gymId, groupId: m.groupId }, data: { groupId: null } });
    }
    void this.audit.log(gym.gymId, gym.email, 'board', 'member.group.unlink', { member: m.fullName });
    return { ok: true as const };
  }

  /**
   * Estadística de los clientes que se hacen InBody: quién está al día con su medición, a
   * quién le toca, y cómo van (cambio de grasa y músculo entre la primera y la última).
   */
  async inbodyOverview(gym: GymContext, branchId?: string) {
    const members = await this.prisma.gymMember.findMany({
      where: { gymId: gym.gymId, deletedAt: null, inbody: true, ...(branchId && { branchId }) },
      select: {
        id: true,
        fullName: true,
        goal: true,
        inbodyEveryWeeks: true,
        leaveDate: true,
        deletedAt: true,
        branch: { select: { id: true, name: true } },
        measurements: {
          where: { deletedAt: null },
          orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
          select: { date: true, weightKg: true, bodyFatPct: true, muscleMassKg: true },
        },
      },
    });
    const n = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));
    const rows = members
      .filter((m) => isActiveMember(m, gym.today))
      .map((m) => {
        const first = m.measurements[0];
        const last = m.measurements[m.measurements.length - 1];
        const every = m.inbodyEveryWeeks ?? 4;
        const next = last ? addDays(last.date, every * 7) : gym.today;
        const delta = (k: 'bodyFatPct' | 'muscleMassKg' | 'weightKg') =>
          first && last && first !== last && first[k] !== null && last[k] !== null ? Math.round((Number(last[k]) - Number(first[k])) * 10) / 10 : null;
        return {
          id: m.id,
          fullName: m.fullName,
          branch: m.branch,
          goal: m.goal,
          everyWeeks: every,
          count: m.measurements.length,
          last: last ? { date: last.date, weightKg: n(last.weightKg), bodyFatPct: n(last.bodyFatPct), muscleMassKg: n(last.muscleMassKg) } : null,
          nextDate: next,
          status: (!last ? 'never' : next <= gym.today ? 'due' : 'ok') as 'never' | 'due' | 'ok',
          fatChange: delta('bodyFatPct'),
          muscleChange: delta('muscleMassKg'),
          weightChange: delta('weightKg'),
        };
      });
    rows.sort((a, b) => (a.status === 'ok' ? 1 : 0) - (b.status === 'ok' ? 1 : 0) || a.nextDate.localeCompare(b.nextDate) || a.fullName.localeCompare(b.fullName, 'es'));
    const avg = (xs: Array<number | null>) => {
      const v = xs.filter((x): x is number => x !== null);
      return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : null;
    };
    return {
      summary: {
        total: rows.length,
        ok: rows.filter((r) => r.status === 'ok').length,
        due: rows.filter((r) => r.status === 'due').length,
        never: rows.filter((r) => r.status === 'never').length,
        tracked: rows.filter((r) => r.fatChange !== null || r.muscleChange !== null).length,
        avgFatChange: avg(rows.map((r) => r.fatChange)),
        avgMuscleChange: avg(rows.map((r) => r.muscleChange)),
        avgWeightChange: avg(rows.map((r) => r.weightChange)),
        improved: rows.filter((r) => (r.fatChange ?? 0) < 0 || (r.muscleChange ?? 0) > 0).length,
      },
      rows,
    };
  }

  /**
   * Avance del socio en la app. Por privacidad, el gym SOLO ve lo que el socio
   * hizo con las rutinas del gym — nunca sus hábitos o notas personales. La
   * conexión con la app (rutina del gym → completions) llega con los cambios de
   * la app; mientras tanto se informa si ya tiene cuenta.
   */
  async progress(gym: GymContext, id: string) {
    const m = await this.prisma.gymMember.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: null },
      select: { email: true },
    });
    if (!m) throw new NotFoundException('Cliente no encontrado');
    const usesApp = (await this.appUsers([m.email])).has(m.email);
    return { usesApp, connected: false, daysTrained: null, routinesCompleted: null };
  }

  // ── Escritura ──────────────────────────────────────────────────────────────

  async create(gym: GymContext, input: MemberInput) {
    const data = await this.withRefs(gym, this.clean(input), input);
    try {
      const m = await this.prisma.gymMember.create({
        data: { ...data, gymId: gym.gymId },
        select: { id: true },
      });
      const f = input.firstMeasurement;
      if (data.inbody && f && (f.weightKg || f.bodyFatPct || f.muscleMassKg || f.visceralFat)) {
        const bmi = f.weightKg && data.heightCm ? Math.round((f.weightKg / (data.heightCm / 100) ** 2) * 10) / 10 : null;
        const d = (n?: number | null) => (n == null ? null : new Prisma.Decimal(n));
        await this.prisma.gymMeasurement.create({
          data: {
            gymId: gym.gymId,
            memberId: m.id,
            date: gym.today,
            weightKg: d(f.weightKg),
            bodyFatPct: d(f.bodyFatPct),
            muscleMassKg: d(f.muscleMassKg),
            visceralFat: d(f.visceralFat),
            bmi: d(bmi),
            createdByEmail: gym.email,
          },
        });
      }
      void this.audit.log(gym.gymId, gym.email, 'board', 'member.add', { name: input.fullName });
      return m;
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException('Ya hay un cliente con ese correo en este gimnasio');
      }
      throw e;
    }
  }

  /**
   * Confirmar un cliente "por revisar": quita el aviso sin tener que volver a
   * editar sus datos. Deja de ser "por revisar" y pasa a contar como cliente.
   */
  async confirm(gym: GymContext, id: string) {
    const m = await this.mustOwn(gym, id);
    await this.prisma.gymMember.update({ where: { id }, data: { reviewNotes: null } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'member.confirm', { name: m.fullName });
    return { ok: true };
  }

  async update(gym: GymContext, id: string, input: MemberInput) {
    await this.mustOwn(gym, id);
    const data = await this.withRefs(gym, this.clean(input), input);
    try {
      await this.prisma.gymMember.update({ where: { id }, data: { ...data, reviewNotes: null } });
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException('Ya hay un cliente con ese correo en este gimnasio');
      }
      throw e;
    }
    return { ok: true };
  }

  /**
   * Confirmar un pago exige la contraseña del dueño o de un gerente del gimnasio (la de
   * quien esté en la caja o la de quien autoriza). Los entrenadores nunca pueden. Devuelve
   * el correo de quien autorizó.
   */
  private async authorizePayment(gym: GymContext, password?: string | null) {
    if (gym.role === 'TRAINER') throw new ForbiddenException('Los entrenadores no pueden confirmar pagos.');
    if (!password) throw new ForbiddenException('Escriba la contraseña del gerente o del jefe para confirmar el pago.');
    const staff = await this.prisma.gymStaff.findMany({
      where: { gymId: gym.gymId, removedAt: null, role: { in: ['OWNER', 'MANAGER'] } },
      select: { email: true },
    });
    const users = await this.prisma.user.findMany({
      where: { email: { in: staff.map((s) => s.email) }, passwordHash: { not: null } },
      select: { email: true, passwordHash: true },
    });
    for (const u of users) {
      if (await bcrypt.compare(password, u.passwordHash!)) return u.email.toLowerCase();
    }
    throw new ForbiddenException('Esa contraseña no es de un gerente ni del jefe de este gimnasio.');
  }

  async markPaid(gym: GymContext, id: string, opts: { amount?: number | null; method?: string | null; password?: string | null } = {}) {
    const authorizedBy = await this.authorizePayment(gym, opts.password);
    const g = await this.prisma.gym.findUnique({ where: { id: gym.gymId }, select: { monthlyFee: true } });
    return this.prisma.$transaction(async (tx) => {
      const m = await tx.gymMember.findFirst({
        where: { id, gymId: gym.gymId, deletedAt: null },
        select: { dueDate: true, plan: { select: { id: true, price: true, duration: true } } },
      });
      if (!m) throw new NotFoundException('Cliente no encontrado');
      // Suma la duración de su plan (sin plan: un mes), contando desde el
      // vencimiento y no desde hoy: si debía dos meses y paga uno, sigue debiendo uno.
      const newDue = m.plan ? dueAfterPlan(m.dueDate, m.plan.duration) : nextDueDate(m.dueDate);
      // Compare-and-set sobre dueDate: dos clics seguidos (o dos recepcionistas a
      // la vez) no pueden extender dos veces creyendo que extendieron una.
      const res = await tx.gymMember.updateMany({
        where: { id, dueDate: m.dueDate },
        data: { dueDate: newDue },
      });
      if (res.count !== 1) throw new ConflictException('El pago cambió mientras tanto; recargue');
      const p = await tx.gymPayment.create({
        data: {
          gymId: gym.gymId,
          memberId: id,
          prevDueDate: m.dueDate,
          newDueDate: newDue,
          amount: opts.amount ?? m.plan?.price ?? g?.monthlyFee ?? null,
          method: opts.method?.trim() || null,
          createdByEmail: gym.email,
          authorizedByEmail: authorizedBy,
        },
      });
      return { paymentId: p.id, dueDate: newDue, status: paymentStatus(newDue, gym.today, gym.reminderDays) };
    });
  }

  /** "A quién cobrar": vencidos y por vencer, con el monto de su plan. */
  async collections(gym: GymContext, branchId?: string) {
    const rows = (await this.loadRows(gym, branchId)).filter((r) => r.active && r.status !== 'ok');
    rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.fullName.localeCompare(b.fullName, 'es'));
    const items = rows.map((r) => ({
      id: r.id,
      fullName: r.fullName,
      phone: r.phone,
      email: r.email,
      dueDate: r.dueDate,
      status: r.status,
      planName: r.plan?.name ?? null,
      amount: r.plan?.price ?? null,
    }));
    const sum = (st: string) => items.filter((i) => i.status === st).reduce((t, i) => t + (i.amount ?? 0), 0);
    return {
      today: gym.today,
      reminderDays: gym.reminderDays,
      overdueTotal: sum('overdue'),
      soonTotal: sum('soon'),
      total: sum('overdue') + sum('soon'),
      items,
    };
  }

  /**
   * Importar clientes desde el Excel (las filas ya vienen leídas por el panel).
   * Entran todos: lo que venga mal se corrige solo (hoy, sede principal, sin plan) y
   * el cliente queda "pendiente de revisión" con la lista de lo que falta. Solo se
   * descartan las filas vacías. `dryRun` solo cuenta.
   */
  async importMembers(gym: GymContext, rows: ImportRow[], dryRun: boolean, branchId?: string) {
    if (rows.length === 0) throw new BadRequestException('El archivo no tiene filas');
    if (rows.length > MAX_IMPORT_ROWS) throw new BadRequestException(`Máximo ${MAX_IMPORT_ROWS} clientes por archivo`);
    const [plans, branches, existing] = await Promise.all([
      this.prisma.gymPlan.findMany({
        where: { gymId: gym.gymId, active: true, ...(branchId && { OR: [{ branchId: null }, { branchId }] }) },
        select: { id: true, name: true, duration: true },
      }),
      this.prisma.gymBranch.findMany({ where: { gymId: gym.gymId, active: true }, select: { id: true, name: true, isMain: true } }),
      this.prisma.gymMember.findMany({ where: { gymId: gym.gymId }, select: { email: true } }),
    ]);
    const planBy = new Map(plans.map((p) => [normalize(p.name), p]));
    const branchBy = new Map(branches.map((b) => [normalize(b.name), b]));
    // Con una sede elegida, todos los clientes del archivo entran a esa sede.
    const fixed = branchId ? branches.find((b) => b.id === branchId) : undefined;
    if (branchId && !fixed) throw new BadRequestException('Esa sede no existe');
    const main = fixed ?? branches.find((b) => b.isMain) ?? branches[0] ?? null;
    const seen = new Set(existing.map((e) => e.email.toLowerCase()));
    const skipped: Array<{ row: number; name: string; message: string }> = [];
    const reviews: Array<{ row: number; name: string; message: string }> = [];
    const valid: Array<Prisma.GymMemberCreateManyInput> = [];

    rows.forEach((r, i) => {
      const row = i + 2; // la fila 1 del Excel son los encabezados
      const text = (v: unknown) => (v ?? '').toString().trim();
      let name = text(r.fullName);
      let email = text(r.email).toLowerCase();
      const phone = text(r.phone);
      if (!name && !email && !phone) return skipped.push({ row, name: '(fila vacía)', message: 'No tiene nombre, correo ni teléfono' });
      const issues: string[] = [];

      if (name.length < 2) {
        name = email.includes('@') ? email.split('@')[0] : phone || 'Sin nombre';
        issues.push('Falta el nombre');
      }
      if (!email) {
        issues.push('Falta el correo');
        email = '';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        issues.push(`El correo "${email}" no es válido`);
        email = '';
      } else if (seen.has(email)) {
        issues.push(`El correo ${email} ya estaba en el gimnasio o repetido en el archivo`);
        email = '';
      }
      // Sin correo propio entra con uno de relleno único, para poder completarlo después.
      const stored = email || `${randomUUID()}${NO_EMAIL_SUFFIX}`;
      if (email) seen.add(email);

      const planName = text(r.plan);
      const plan = planName ? planBy.get(normalize(planName)) : undefined;
      if (planName && !plan) issues.push(`No existe el plan "${planName}"`);
      const branchName = fixed ? '' : text(r.branch);
      let branch = branchName ? branchBy.get(normalize(branchName)) : main;
      if (branchName && !branch) {
        issues.push(`No existe la sede "${branchName}"`);
        branch = main ?? undefined;
      }
      let start = text(r.startDate) || gym.today;
      if (!isDayKey(start)) {
        issues.push('La fecha de inicio no se entiende, se usó la de hoy');
        start = gym.today;
      }
      let due = text(r.dueDate);
      if (due && !isDayKey(due)) {
        issues.push('La fecha "pagado hasta" no se entiende, se calculó con el plan');
        due = '';
      }
      if (due && due < start) {
        issues.push('El vencimiento era antes del inicio, se calculó con el plan');
        due = '';
      }
      due ||= plan ? dueAfterPlan(start, plan.duration) : addMonths(start, 1);

      const reviewNotes = issues.length ? issues.join('. ').slice(0, 600) : null;
      if (reviewNotes) reviews.push({ row, name, message: issues.join('. ') });
      valid.push({
        gymId: gym.gymId,
        fullName: name,
        email: stored,
        phone: phone || null,
        idNumber: text(r.idNumber) || null,
        notes: text(r.notes) || null,
        planId: plan?.id ?? null,
        branchId: branch?.id ?? null,
        startDate: start,
        dueDate: due,
        reviewNotes,
      });
    });

    if (!dryRun && valid.length > 0) await this.prisma.gymMember.createMany({ data: valid });
    return {
      total: rows.length,
      valid: valid.length,
      imported: dryRun ? 0 : valid.length,
      pending: reviews.length,
      reviews,
      errors: skipped,
    };
  }

  async undoPayment(gym: GymContext, paymentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const p = await tx.gymPayment.findFirst({
        where: { id: paymentId, gymId: gym.gymId, undoneAt: null },
      });
      if (!p) throw new NotFoundException('Pago no encontrado');
      if (!canUndoPayment(p.createdAt)) {
        throw new BadRequestException('Ya pasó el minuto para deshacer este pago');
      }
      // Solo si nada movió el vencimiento después de este pago.
      const res = await tx.gymMember.updateMany({
        where: { id: p.memberId, dueDate: p.newDueDate },
        data: { dueDate: p.prevDueDate },
      });
      if (res.count !== 1) throw new ConflictException('El vencimiento cambió después de este pago');
      await tx.gymPayment.update({ where: { id: p.id }, data: { undoneAt: new Date() } });
      return { dueDate: p.prevDueDate };
    });
  }

  /** "Dar de baja al fin de mes": sigue siendo socio hasta el último día del mes. */
  async scheduleLeave(gym: GymContext, id: string) {
    await this.mustOwn(gym, id);
    const leaveDate = endOfMonth(gym.today);
    await this.prisma.gymMember.update({ where: { id }, data: { leaveDate } });
    return { leaveDate };
  }

  async cancelLeave(gym: GymContext, id: string) {
    await this.mustOwn(gym, id);
    await this.prisma.gymMember.update({ where: { id }, data: { leaveDate: null } });
    return { ok: true };
  }

  async remove(gym: GymContext, id: string) {
    const m = await this.mustOwn(gym, id);
    if (!canDeleteMember(m, gym.today)) {
      throw new BadRequestException(
        'Solo se puede eliminar después de que termine su baja (a partir del mes siguiente)',
      );
    }
    await this.prisma.gymMember.update({ where: { id }, data: { deletedAt: new Date() } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'member.remove', { name: m.fullName, memberId: id });
    return { ok: true };
  }

  async restore(gym: GymContext, id: string) {
    const res = await this.prisma.gymMember.updateMany({
      where: { id, gymId: gym.gymId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    if (res.count !== 1) throw new NotFoundException('Cliente no encontrado');
    return { ok: true };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private async loadRows(gym: GymContext, branchId?: string) {
    const records = await this.prisma.gymMember.findMany({
      where: { gymId: gym.gymId, deletedAt: null, ...(branchId && { branchId }) },
      select: memberRowSelect,
    });
    const users = await this.appUsers(records.map((r) => r.email));
    return records.map((r) => this.toRow(r, gym.today, users, gym.reminderDays));
  }

  private toRow(r: MemberRowRecord, today: string, users: Set<string>, soonDays: number) {
    return {
      id: r.id,
      fullName: r.fullName,
      email: realEmail(r.email),
      phone: r.phone,
      reviewNotes: r.reviewNotes,
      dueDate: r.dueDate,
      leaveDate: r.leaveDate,
      status: paymentStatus(r.dueDate, today, soonDays),
      plan: r.plan,
      branch: r.branch,
      active: isActiveMember(r, today),
      usesApp: users.has(r.email),
      routine: r.assignments[0]?.routine ?? null,
    };
  }

  /** Correos (de la lista) que ya tienen cuenta en Recallyah. */
  private async appUsers(emails: string[]): Promise<Set<string>> {
    if (emails.length === 0) return new Set();
    const users = await this.prisma.user.findMany({
      where: { email: { in: emails } },
      select: { email: true },
    });
    return new Set(users.map((u) => u.email.toLowerCase()));
  }

  private async mustOwn(gym: GymContext, id: string) {
    const m = await this.prisma.gymMember.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: null },
      select: { fullName: true, leaveDate: true, deletedAt: true },
    });
    if (!m) throw new NotFoundException('Cliente no encontrado');
    return m;
  }

  /** Sede y plan tienen que ser de este gym; sin sede va a la principal. */
  private async withRefs<T extends object>(gym: GymContext, data: T, input: MemberInput) {
    let branchId = input.branchId || null;
    if (branchId) {
      const ok = await this.prisma.gymBranch.findFirst({ where: { id: branchId, gymId: gym.gymId }, select: { id: true } });
      if (!ok) throw new BadRequestException('La sede no existe');
    } else {
      branchId = (await this.prisma.gymBranch.findFirst({ where: { gymId: gym.gymId, isMain: true }, select: { id: true } }))?.id ?? null;
    }
    const planId = input.planId || null;
    if (planId) {
      const ok = await this.prisma.gymPlan.findFirst({ where: { id: planId, gymId: gym.gymId }, select: { id: true } });
      if (!ok) throw new BadRequestException('El plan no existe');
    }
    return { ...data, branchId, planId };
  }

  private clean(input: MemberInput) {
    const opt = (s?: string | null) => (s && s.trim() ? s.trim() : null);
    for (const [k, v] of [
      ['startDate', input.startDate],
      ['dueDate', input.dueDate],
      ['birthDate', input.birthDate],
    ] as const) {
      if (v && !isDayKey(v)) throw new BadRequestException(`Fecha inválida: ${k}`);
    }
    if (input.dueDate < input.startDate) {
      throw new BadRequestException('El vencimiento no puede ser antes del inicio');
    }
    return {
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: opt(input.phone),
      birthDate: opt(input.birthDate),
      idNumber: opt(input.idNumber),
      emergencyName: opt(input.emergencyName),
      emergencyPhone: opt(input.emergencyPhone),
      startDate: input.startDate,
      dueDate: input.dueDate,
      notes: opt(input.notes),
      // Sin InBody no se guardan los datos propios de la medición (cada cuánto,
      // estatura), PERO el objetivo sí: aunque el cliente no mida al inicio,
      // Recallyah compara su progreso contra el objetivo cuando llegue la
      // primera/segunda medición, así que hay que capturarlo siempre.
      inbody: input.inbody === true,
      inbodyEveryWeeks: input.inbody ? (input.inbodyEveryWeeks ?? 4) : null,
      goal: opt(input.goal),
      heightCm: input.inbody ? (input.heightCm ?? null) : null,
    };
  }
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
