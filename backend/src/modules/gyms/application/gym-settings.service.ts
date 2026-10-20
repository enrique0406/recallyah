import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { GymStaffRole } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { isActiveMember, planTier } from '../domain/membership';
import { resolvePermissions } from '../domain/permissions';
import { newQrToken } from '../domain/qr';
import { billingStage, dayKey, setupStage } from '../domain/gym-billing';
import { GymInvitesService } from './gym-invites.service';
import { DEFAULT_EXERCISES, DEFAULT_QUESTIONS } from '../domain/defaults';

export interface GymInfoInput {
  name: string;
  location?: string | null;
  ownerName?: string | null;
  ownerPhone?: string | null;
  managerName?: string | null;
  managerPhone?: string | null;
  monthlyFee?: number | null;
  phone?: string | null;
  email?: string | null;
  country?: string;
  currency?: string;
  timezone?: string;
  hours?: string | null;
  logoUrl?: string | null;
  ownerEmail?: string | null;
  managerEmail?: string | null;
  reminderDays?: number;
}

export { newQrToken };

// "Mi gimnasio": datos del gym, QR, personal y plan. También el alta de gyms
// (la hace el backoffice de Recallyah, no el gym).
@Injectable()
export class GymSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invites: GymInvitesService,
  ) {}

  /** Gyms donde el usuario de la sesión es personal activo (selector del panel). */
  async myGyms(email: string) {
    const rows = await this.prisma.gymStaff.findMany({
      where: { email: email.trim().toLowerCase(), removedAt: null, gym: { disabledAt: null } },
      select: { role: true, permissions: true, gym: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.gym.id,
      name: r.gym.name,
      role: r.role,
      permissions: resolvePermissions(r.role, r.permissions),
    }));
  }

  async get(gym: GymContext) {
    const g = await this.prisma.gym.findUniqueOrThrow({ where: { id: gym.gymId } });
    const members = await this.prisma.gymMember.findMany({
      where: { gymId: gym.gymId, deletedAt: null },
      select: { leaveDate: true, deletedAt: true },
    });
    const active = members.filter((m) => isActiveMember(m, gym.today)).length;
    return {
      id: g.id,
      name: g.name,
      location: g.location,
      ownerName: g.ownerName,
      ownerPhone: g.ownerPhone,
      managerName: g.managerName,
      managerPhone: g.managerPhone,
      phone: g.phone,
      email: g.email,
      country: g.country,
      currency: g.currency,
      hours: g.hours,
      logoUrl: g.logoUrl,
      ownerEmail: g.ownerEmail,
      managerEmail: g.managerEmail,
      reminderDays: g.reminderDays,
      timezone: g.timezone,
      qrToken: g.qrToken,
      monthlyFee: g.monthlyFee,
      activeMembers: active,
      plan: planTier(active),
    };
  }

  async update(gym: GymContext, input: GymInfoInput) {
    const opt = (s?: string | null) => (s && s.trim() ? s.trim() : null);
    await this.prisma.gym.update({
      where: { id: gym.gymId },
      data: {
        name: input.name.trim(),
        location: opt(input.location),
        ownerName: opt(input.ownerName),
        ownerPhone: opt(input.ownerPhone),
        managerName: opt(input.managerName),
        managerPhone: opt(input.managerPhone),
        phone: opt(input.phone),
        email: opt(input.email)?.toLowerCase() ?? null,
        hours: opt(input.hours),
        logoUrl: opt(input.logoUrl),
        ownerEmail: opt(input.ownerEmail)?.toLowerCase() ?? null,
        managerEmail: opt(input.managerEmail)?.toLowerCase() ?? null,
        ...(input.country && { country: input.country.toUpperCase() }),
        ...(input.currency && { currency: input.currency.toUpperCase() }),
        ...(input.timezone && { timezone: input.timezone }),
        ...(input.monthlyFee !== undefined && { monthlyFee: input.monthlyFee }),
      },
    });
    // Los datos del gimnasio son los de su primera sede: completan la principal sin pisar lo que ya tenga.
    const main = await this.prisma.gymBranch.findFirst({ where: { gymId: gym.gymId, isMain: true } });
    if (main) {
      await this.prisma.gymBranch.update({
        where: { id: main.id },
        data: {
          ...(!main.address && opt(input.location) && { address: opt(input.location) }),
          ...(!main.phone && opt(input.phone) && { phone: opt(input.phone) }),
          ...(!main.hours && opt(input.hours) && { hours: opt(input.hours) }),
        },
      });
    }
    return { ok: true };
  }

  /** Guía de inicio de Hoy: 6 pasos y cuáles ya están hechos. */
  async onboarding(gym: GymContext) {
    const [g, plans, members, routines] = await Promise.all([
      this.prisma.gym.findUniqueOrThrow({ where: { id: gym.gymId }, select: { name: true, phone: true, hours: true, qrPrintedAt: true } }),
      this.prisma.gymPlan.count({ where: { gymId: gym.gymId, active: true } }),
      this.prisma.gymMember.count({ where: { gymId: gym.gymId, deletedAt: null } }),
      this.prisma.gymRoutine.count({ where: { gymId: gym.gymId, isTemplate: true, archivedAt: null } }),
    ]);
    const steps = [
      { key: 'login', done: true },
      { key: 'info', done: Boolean(g.phone && g.hours) },
      { key: 'plans', done: plans > 0 },
      { key: 'members', done: members > 0 },
      { key: 'routine', done: routines > 0 },
      { key: 'qr', done: Boolean(g.qrPrintedAt) },
    ];
    const done = steps.filter((s) => s.done).length;
    return { steps, done, total: steps.length, complete: done === steps.length };
  }

  async markQrPrinted(gym: GymContext) {
    await this.prisma.gym.update({ where: { id: gym.gymId }, data: { qrPrintedAt: new Date() } });
    return { ok: true };
  }

  async setReminderDays(gym: GymContext, days: number) {
    await this.prisma.gym.update({ where: { id: gym.gymId }, data: { reminderDays: days } });
    return { ok: true };
  }

  /** Revocar el QR = generar uno nuevo. El impreso deja de funcionar. */
  async rotateQr(gym: GymContext) {
    const qrToken = newQrToken();
    await this.prisma.gym.update({ where: { id: gym.gymId }, data: { qrToken } });
    await this.prisma.gymBranch.updateMany({ where: { gymId: gym.gymId, isMain: true }, data: { qrToken } });
    return { qrToken };
  }

  /** Correos de socios activos: el candado del Pro gratis en la app. */
  async memberEmails(gym: GymContext) {
    const members = await this.prisma.gymMember.findMany({
      where: { gymId: gym.gymId, deletedAt: null },
      select: { fullName: true, email: true, leaveDate: true, deletedAt: true },
      orderBy: { fullName: 'asc' },
    });
    return members
      .filter((m) => isActiveMember(m, gym.today))
      .map((m) => ({ fullName: m.fullName, email: m.email }));
  }

  // ── Personal ───────────────────────────────────────────────────────────────

  /** Equipo: activos, desactivados e invitados (con su sede y estado). */
  async staff(gym: GymContext) {
    const [rows, invites] = await Promise.all([
      this.prisma.gymStaff.findMany({
        where: { gymId: gym.gymId },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        include: { branch: { select: { name: true } } },
      }),
      this.prisma.gymInvite.findMany({
        where: { gymId: gym.gymId, acceptedAt: null, revokedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    const members = rows.map((s) => ({
      id: s.id,
      email: s.email,
      name: s.name,
      role: s.role,
      branchId: s.branchId,
      branchName: s.branch?.name ?? null,
      permissions: resolvePermissions(s.role, s.permissions),
      status: s.removedAt ? ('disabled' as const) : ('active' as const),
      isMe: s.email === gym.email,
    }));
    const pending = invites.map((i) => ({
      id: i.id,
      email: i.email,
      name: i.name,
      role: i.role,
      branchId: i.branchId,
      branchName: null as string | null,
      permissions: resolvePermissions(i.role, i.permissions),
      status: (i.expiresAt < new Date() ? 'expired' : 'invited') as 'invited' | 'expired',
      isMe: false,
    }));
    return [...members, ...pending];
  }

  /** Reactivar a alguien desactivado (el equipo no se elimina). */
  async reactivateStaff(gym: GymContext, id: string) {
    const s = await this.prisma.gymStaff.findFirst({ where: { id, gymId: gym.gymId, removedAt: { not: null } } });
    if (!s) throw new NotFoundException('Persona no encontrada');
    this.assertCanGrant(gym, s.role);
    if (gym.role !== 'OWNER' && s.role !== 'TRAINER') throw new ForbiddenException('Solo un dueño puede reactivar a este cargo');
    await this.prisma.gymStaff.update({ where: { id }, data: { removedAt: null } });
    return { ok: true };
  }

  async addStaff(gym: GymContext, input: { email: string; name?: string | null; role: GymStaffRole }) {
    this.assertCanGrant(gym, input.role);
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.gymStaff.findUnique({ where: { gymId_email: { gymId: gym.gymId, email } } });
    if (existing && !existing.removedAt) throw new ConflictException('Esa persona ya es parte del personal');
    const data = { name: input.name?.trim() || null, role: input.role, removedAt: null };
    const s = existing
      ? await this.prisma.gymStaff.update({ where: { id: existing.id }, data })
      : await this.prisma.gymStaff.create({ data: { gymId: gym.gymId, email, ...data } });
    return { id: s.id };
  }

  async changeRole(gym: GymContext, id: string, role: GymStaffRole) {
    const s = await this.mustOwnStaff(gym, id);
    // Cambiar el rol de un dueño, o dar el de dueño, es cosa de dueños.
    this.assertCanGrant(gym, role);
    if (s.role === 'OWNER' && gym.role !== 'OWNER') throw new ForbiddenException('Solo un dueño puede cambiar a otro dueño');
    if (s.role === 'OWNER' && role !== 'OWNER') await this.assertNotLastOwner(gym);
    await this.prisma.gymStaff.update({ where: { id }, data: { role } });
    return { ok: true };
  }

  /** El dueño decide qué puede hacer cada persona. El dueño siempre conserva todo. */
  async setStaffPermissions(gym: GymContext, id: string, permissions: string[]) {
    const s = await this.mustOwnStaff(gym, id);
    if (s.role === 'OWNER') throw new ForbiddenException('El dueño siempre tiene todos los permisos');
    if (gym.role !== 'OWNER' && s.role !== 'TRAINER') throw new ForbiddenException('Solo un dueño puede cambiar los permisos de este cargo');
    await this.prisma.gymStaff.update({ where: { id }, data: { permissions } });
    return { ok: true };
  }

  async removeStaff(gym: GymContext, id: string) {
    const s = await this.mustOwnStaff(gym, id);
    if (gym.role !== 'OWNER' && s.role !== 'TRAINER') throw new ForbiddenException('El encargado solo desactiva a entrenadores');
    if (s.role === 'OWNER') await this.assertNotLastOwner(gym);
    await this.prisma.gymStaff.update({ where: { id }, data: { removedAt: new Date() } });
    return { ok: true };
  }

  // ── Alta de gyms (backoffice de Recallyah) ────────────────────────────────

  private gymSeed(input: GymInfoInput & { ownerEmail: string; timezone?: string }) {
    const qr = newQrToken();
    return {
      name: input.name.trim(),
      location: input.location?.trim() || null,
      ownerName: input.ownerName?.trim() || null,
      ownerPhone: input.ownerPhone?.trim() || null,
      phone: input.phone?.trim() || null,
      country: (input.country || 'CR').toUpperCase(),
      currency: (input.currency || 'CRC').toUpperCase(),
      timezone: input.timezone || 'America/Costa_Rica',
      qrToken: qr,
      ownerEmail: input.ownerEmail.trim().toLowerCase(),
      branches: { create: { name: 'Sede principal', isMain: true, qrToken: qr } },
      exercises: { create: DEFAULT_EXERCISES.map((e) => ({ ...e })) },
      questions: {
        create: DEFAULT_QUESTIONS.map((q, order) => ({
          text: q.text,
          type: q.type,
          options: q.options ?? undefined,
          order,
        })),
      },
    };
  }

  async createGym(input: GymInfoInput & { ownerEmail: string; timezone?: string }) {
    const g = await this.prisma.gym.create({ data: this.gymSeed(input), select: { id: true, name: true } });
    // El dueño no queda como personal hasta que acepte la invitación.
    const invite = await this.invites.create(g.id, {
      email: input.ownerEmail.trim().toLowerCase(),
      name: input.ownerName,
      role: 'OWNER',
      invitedBy: null,
    });
    return { ...g, ...(invite.inviteUrl ? { inviteUrl: invite.inviteUrl } : {}) };
  }

  /**
   * Autoservicio: quien se registra recibe su gimnasio (vacío, "Mi gimnasio") y
   * queda como dueño al instante; los datos los completa ya dentro del panel. Un gimnasio
   * más lo da de alta Recallyah.
   */
  async createOwnGym(email: string, input: Partial<GymInfoInput> & { timezone?: string } = {}) {
    const owner = email.trim().toLowerCase();
    const has = await this.prisma.gymStaff.count({ where: { email: owner, removedAt: null, role: 'OWNER', gym: { disabledAt: null } } });
    if (has > 0) throw new ConflictException('Esta cuenta ya tiene un gimnasio. Para otro, escriba a Recallyah.');
    const g = await this.prisma.gym.create({
      data: { ...this.gymSeed({ ...input, name: input.name?.trim() || 'Mi gimnasio', ownerEmail: owner }), staff: { create: { email: owner, name: input.ownerName?.trim() || null, role: 'OWNER' } } },
      select: { id: true, name: true },
    });
    return g;
  }

  /** Seguimiento de gimnasios para el backoffice: etapa de cobro, puesta en marcha y contacto. */
  async listGymsForAdmin(today: (tz: string) => string) {
    const gyms = await this.prisma.gym.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        staff: { where: { removedAt: null }, select: { role: true } },
        branches: { where: { active: true }, select: { id: true } },
        members: { where: { deletedAt: null }, select: { leaveDate: true, deletedAt: true } },
        _count: { select: { plans: { where: { active: true } }, routines: { where: { isTemplate: true, archivedAt: null } } } },
      },
    });
    return gyms.map((g) => {
      const day = today(g.timezone);
      const active = g.members.filter((m) => isActiveMember(m, day)).length;
      const steps = [Boolean(g.phone && g.hours), g._count.plans > 0, g.members.length > 0, g._count.routines > 0, Boolean(g.qrPrintedAt)];
      const done = steps.filter(Boolean).length;
      const bill = billingStage(g, day);
      return {
        id: g.id,
        name: g.name,
        location: g.location,
        country: g.country,
        owner: { name: g.ownerName, phone: g.ownerPhone, email: g.ownerEmail },
        activeMembers: active,
        staffCount: g.staff.length,
        // Cada sede activa es un plan a cobrar.
        branches: g.branches.length,
        plan: planTier(active),
        setup: { stage: setupStage(g, done, steps.length), done, total: steps.length },
        billing: { ...bill, paidUntil: g.paidUntil ? dayKey(g.paidUntil) : null },
        adminNotes: g.adminNotes,
        createdAt: g.createdAt,
        disabledAt: g.disabledAt,
      };
    });
  }

  /** Un encargado regional solo toca gimnasios de su país. */
  async assertGymInRegion(gymId: string, region: string | null) {
    const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { country: true } });
    if (!gym) throw new NotFoundException('Gimnasio no encontrado');
    if (region && gym.country !== region) throw new ForbiddenException('Ese gimnasio es de otro país');
  }

  /** Sedes de un gym con sus socios activos (cada sede activa es un plan a cobrar). */
  async branchesForAdmin(gymId: string, today: (tz: string) => string) {
    const gym = await this.prisma.gym.findUnique({
      where: { id: gymId },
      select: {
        timezone: true,
        branches: {
          orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
          include: { members: { where: { deletedAt: null }, select: { leaveDate: true, deletedAt: true } } },
        },
      },
    });
    if (!gym) throw new NotFoundException('Gimnasio no encontrado');
    const day = today(gym.timezone);
    return gym.branches.map((b) => ({
      id: b.id,
      name: b.name,
      address: b.address,
      phone: b.phone,
      plan: b.plan,
      isMain: b.isMain,
      active: b.active,
      activeMembers: b.members.filter((m) => isActiveMember(m, day)).length,
    }));
  }

  /** Recallyah anota hasta cuándo pagó el gimnasio y sus notas de seguimiento. */
  async setBilling(gymId: string, input: { paidUntil?: string | null; adminNotes?: string | null }) {
    const exists = await this.prisma.gym.count({ where: { id: gymId } });
    if (!exists) throw new NotFoundException('Gimnasio no encontrado');
    await this.prisma.gym.update({
      where: { id: gymId },
      data: {
        ...(input.paidUntil !== undefined && { paidUntil: input.paidUntil ? new Date(`${input.paidUntil}T12:00:00.000Z`) : null }),
        ...(input.adminNotes !== undefined && { adminNotes: input.adminNotes?.trim() || null }),
      },
    });
    return { ok: true };
  }

  /** Revocar el QR de un gym (lo hace Recallyah, no el gym). */
  async rotateQrFor(gymId: string) {
    const qrToken = newQrToken();
    const res = await this.prisma.gym.updateMany({ where: { id: gymId }, data: { qrToken } });
    if (res.count !== 1) throw new NotFoundException('Gimnasio no encontrado');
    await this.prisma.gymBranch.updateMany({ where: { gymId, isMain: true }, data: { qrToken } });
    return { ok: true };
  }

  async setGymDisabled(id: string, disabled: boolean) {
    const res = await this.prisma.gym.updateMany({ where: { id }, data: { disabledAt: disabled ? new Date() : null } });
    if (res.count !== 1) throw new NotFoundException('Gimnasio no encontrado');
    return { ok: true };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private assertCanGrant(gym: GymContext, role: GymStaffRole) {
    if (role === 'OWNER' && gym.role !== 'OWNER') throw new ForbiddenException('Solo un dueño puede nombrar a otro dueño');
  }

  private async assertNotLastOwner(gym: GymContext) {
    const owners = await this.prisma.gymStaff.count({ where: { gymId: gym.gymId, role: 'OWNER', removedAt: null } });
    if (owners <= 1) throw new BadRequestException('El gimnasio necesita al menos un dueño');
  }

  private async mustOwnStaff(gym: GymContext, id: string) {
    const s = await this.prisma.gymStaff.findFirst({ where: { id, gymId: gym.gymId, removedAt: null } });
    if (!s) throw new NotFoundException('Persona no encontrada');
    return s;
  }
}
