import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import {
  canDeleteMember,
  canUndoPayment,
  endOfMonth,
  isActiveMember,
  isDayKey,
  nextDueDate,
  paymentStatus,
  type PaymentStatus,
} from '../domain/membership';

export type MemberFilter = 'all' | 'ok' | 'soon' | 'overdue' | 'noroutine' | 'left';

export interface MemberInput {
  fullName: string;
  email: string;
  phone?: string | null;
  birthDate?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  startDate: string;
  dueDate: string;
  notes?: string | null;
}

const memberRowSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  dueDate: true,
  leaveDate: true,
  deletedAt: true,
  createdAt: true,
  assignments: {
    where: { endedAt: null },
    select: { routine: { select: { id: true, name: true } } },
    take: 1,
  },
} satisfies Prisma.GymMemberSelect;

type MemberRowRecord = Prisma.GymMemberGetPayload<{ select: typeof memberRowSelect }>;

@Injectable()
export class GymMembersService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Lectura ────────────────────────────────────────────────────────────────

  async home(gym: GymContext) {
    const rows = await this.loadRows(gym);
    const active = rows.filter((r) => r.active);
    return {
      today: gym.today,
      total: active.length,
      ok: active.filter((r) => r.status === 'ok').length,
      soon: active.filter((r) => r.status === 'soon').length,
      overdue: active.filter((r) => r.status === 'overdue').length,
      withoutRoutine: active.filter((r) => !r.routine).length,
    };
  }

  async list(gym: GymContext, filter: MemberFilter = 'all', q?: string) {
    let rows = await this.loadRows(gym);
    rows = filter === 'left' ? rows.filter((r) => !r.active) : rows.filter((r) => r.active);
    if (filter === 'ok' || filter === 'soon' || filter === 'overdue') {
      rows = rows.filter((r) => r.status === filter);
    } else if (filter === 'noroutine') {
      rows = rows.filter((r) => !r.routine);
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
        assignments: {
          where: { endedAt: null },
          take: 1,
          include: { routine: { select: { id: true, name: true } } },
        },
      },
    });
    if (!m) throw new NotFoundException('Miembro no encontrado');
    const usesApp = (await this.appUsers([m.email])).has(m.email);
    return {
      id: m.id,
      fullName: m.fullName,
      email: m.email,
      phone: m.phone,
      birthDate: m.birthDate,
      emergencyName: m.emergencyName,
      emergencyPhone: m.emergencyPhone,
      startDate: m.startDate,
      dueDate: m.dueDate,
      notes: m.notes,
      leaveDate: m.leaveDate,
      createdAt: m.createdAt,
      status: paymentStatus(m.dueDate, gym.today),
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
        by: p.createdByEmail,
      })),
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
    if (!m) throw new NotFoundException('Miembro no encontrado');
    const usesApp = (await this.appUsers([m.email])).has(m.email);
    return { usesApp, connected: false, daysTrained: null, routinesCompleted: null };
  }

  // ── Escritura ──────────────────────────────────────────────────────────────

  async create(gym: GymContext, input: MemberInput) {
    const data = this.clean(input);
    try {
      const m = await this.prisma.gymMember.create({
        data: { ...data, gymId: gym.gymId },
        select: { id: true },
      });
      return m;
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException('Ya hay un miembro con ese correo en este gimnasio');
      }
      throw e;
    }
  }

  async update(gym: GymContext, id: string, input: MemberInput) {
    await this.mustOwn(gym, id);
    const data = this.clean(input);
    try {
      await this.prisma.gymMember.update({ where: { id }, data });
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException('Ya hay un miembro con ese correo en este gimnasio');
      }
      throw e;
    }
    return { ok: true };
  }

  async markPaid(gym: GymContext, id: string, amount?: number | null) {
    // Sin monto explícito se usa el precio de la mensualidad del gym (si hay).
    const fee =
      amount ?? (await this.prisma.gym.findUnique({ where: { id: gym.gymId }, select: { monthlyFee: true } }))?.monthlyFee ?? null;
    return this.prisma.$transaction(async (tx) => {
      const m = await tx.gymMember.findFirst({
        where: { id, gymId: gym.gymId, deletedAt: null },
        select: { dueDate: true },
      });
      if (!m) throw new NotFoundException('Miembro no encontrado');
      const newDue = nextDueDate(m.dueDate);
      // Compare-and-set sobre dueDate: dos clics seguidos (o dos recepcionistas a
      // la vez) no pueden extender dos meses creyendo que extendieron uno.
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
          amount: fee,
          createdByEmail: gym.email,
        },
      });
      return { paymentId: p.id, dueDate: newDue, status: paymentStatus(newDue, gym.today) };
    });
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
    return { ok: true };
  }

  async restore(gym: GymContext, id: string) {
    const res = await this.prisma.gymMember.updateMany({
      where: { id, gymId: gym.gymId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    if (res.count !== 1) throw new NotFoundException('Miembro no encontrado');
    return { ok: true };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private async loadRows(gym: GymContext) {
    const records = await this.prisma.gymMember.findMany({
      where: { gymId: gym.gymId, deletedAt: null },
      select: memberRowSelect,
    });
    const users = await this.appUsers(records.map((r) => r.email));
    return records.map((r) => this.toRow(r, gym.today, users));
  }

  private toRow(r: MemberRowRecord, today: string, users: Set<string>) {
    return {
      id: r.id,
      fullName: r.fullName,
      email: r.email,
      phone: r.phone,
      dueDate: r.dueDate,
      leaveDate: r.leaveDate,
      status: paymentStatus(r.dueDate, today),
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
      select: { leaveDate: true, deletedAt: true },
    });
    if (!m) throw new NotFoundException('Miembro no encontrado');
    return m;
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
      emergencyName: opt(input.emergencyName),
      emergencyPhone: opt(input.emergencyPhone),
      startDate: input.startDate,
      dueDate: input.dueDate,
      notes: opt(input.notes),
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
