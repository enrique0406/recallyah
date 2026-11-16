import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { GymStaffRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { isActiveMember, planTier } from '../domain/membership';
import { resolvePermissions } from '../domain/permissions';
import { newQrToken } from '../domain/qr';
import { easyPassword } from '../domain/easy-password';
import { billingStage, dayKey, setupStage } from '../domain/gym-billing';
import { staffCapacity } from '../domain/staff-capacity';
import { isPlatformOwner } from '../domain/platform-owner';
import { GYM_COLORS, isGymColor } from '../domain/gym-colors';
import { GymAuditService } from './gym-audit.service';
import { DEFAULT_EXERCISES, DEFAULT_QUESTIONS } from '../domain/defaults';

const BCRYPT_ROUNDS = 12;
const NOTIF_CHARACTERS = ['blue', 'purple', 'green', 'pink', 'yellow'] as const;

/** Funciones del gym sobre las que el gimnasio puede pedir mejoras (Perfil → Solicitudes). */
export const IMPROVEMENT_CATEGORIES = ['clientes', 'rutinas', 'clases', 'cobros', 'app', 'otro'] as const;
const IMPROVEMENT_STATUSES = ['open', 'read', 'done'] as const;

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
  /** Color de marca (hex): tiñe el Board y las rutinas con #gym en la app. */
  color?: string | null;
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
    private readonly audit: GymAuditService,
  ) {}

  /** Gyms donde el usuario de la sesión es personal activo (selector del panel). */
  async myGyms(email: string) {
    // Dueño de la plataforma: ve TODOS los gimnasios activos, como dueño.
    if (isPlatformOwner(email)) {
      const all = await this.prisma.gym.findMany({
        where: { disabledAt: null },
        select: { id: true, name: true, color: true },
        orderBy: { createdAt: 'asc' },
      });
      const perms = resolvePermissions('OWNER', null);
      return all.map((g) => ({ id: g.id, name: g.name, color: g.color, role: 'OWNER' as const, permissions: perms }));
    }
    const rows = await this.prisma.gymStaff.findMany({
      where: { email: email.trim().toLowerCase(), removedAt: null, gym: { disabledAt: null } },
      select: { role: true, permissions: true, gym: { select: { id: true, name: true, color: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.gym.id,
      name: r.gym.name,
      color: r.gym.color,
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
      color: g.color,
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

  /** Lo que Recallyah le cobra a este negocio al mes: plan de cada sede + personal que pasa el cupo. */
  async billing(gym: GymContext) {
    const g = await this.prisma.gym.findUniqueOrThrow({ where: { id: gym.gymId }, select: { currency: true, isFounder: true } });
    const [branches, staff] = await Promise.all([
      this.prisma.gymBranch.findMany({ where: { gymId: gym.gymId, active: true }, select: { id: true, name: true, plan: true } }),
      this.prisma.gymStaff.findMany({ where: { gymId: gym.gymId, removedAt: null }, select: { role: true } }),
    ]);
    const codes = [...new Set(branches.map((b) => b.plan))];
    const plans = await this.prisma.gymPlatformPlan.findMany({ where: { code: { in: codes } } });
    const byCode = new Map(plans.map((p) => [p.code, p]));
    const priceOf = (code: string) => {
      const p = byCode.get(code);
      if (!p) return 0;
      if (g.isFounder) return g.currency === 'MXN' ? p.priceMxnFounder : p.priceCrcFounder;
      return g.currency === 'MXN' ? p.priceMxnNormal : p.priceCrcNormal;
    };
    const branchList = branches.map((b) => ({ id: b.id, name: b.name, plan: b.plan, planName: byCode.get(b.plan)?.name ?? b.plan, price: priceOf(b.plan) }));
    const planTotal = branchList.reduce((n, b) => n + b.price, 0);
    const used = {
      managers: staff.filter((s) => s.role === 'MANAGER').length,
      trainers: staff.filter((s) => s.role === 'TRAINER').length,
    };
    const caps = branches.map((b) => byCode.get(b.plan) ?? { maxManagers: null, maxTrainers: null });
    const capacity = staffCapacity(caps, used, g.currency);
    return { currency: g.currency, branches: branchList, planTotal, capacity, total: planTotal + capacity.extraFee };
  }

  async update(gym: GymContext, input: GymInfoInput) {
    const opt = (s?: string | null) => (s && s.trim() ? s.trim() : null);
    const before = await this.prisma.gym.findUnique({ where: { id: gym.gymId }, select: { color: true } });
    // Solo colores del tema de la app (los de las etiquetas). Un color viejo que ya tenía el gym no estorba: se valida solo si cambia.
    const wanted = opt(input.color)?.toLowerCase() ?? null;
    if (wanted && wanted !== (before?.color ?? '').toLowerCase() && !isGymColor(wanted)) {
      throw new BadRequestException(`Elija uno de los colores del tema (${GYM_COLORS.length} disponibles).`);
    }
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
        color: opt(input.color),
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
    void this.audit.log(gym.gymId, gym.email, 'board', 'gym.update');
    // El color del gimnasio es el color de las carpetas de rutinas en la app: si cambió, se actualiza allá.
    const newColor = opt(input.color);
    if (newColor && newColor !== before?.color) void this.syncGymTagColor(gym.gymId, newColor).catch(() => undefined);
    return { ok: true };
  }

  /**
   * Guía de inicio de Hoy: 6 pasos y cuáles ya están hechos.
   * Con `branchId` la guía es DE ESA SEDE: datos, clientes y QR se cuentan solo de
   * esa sede (una sede nueva arranca su propia guía). Planes y rutinas son del
   * gimnasio (se comparten entre sedes), así que se cuentan igual para todas.
   */
  async onboarding(gym: GymContext, branchId?: string) {
    const branch = branchId
      ? await this.prisma.gymBranch.findFirst({
          where: { id: branchId, gymId: gym.gymId, active: true },
          select: { id: true, phone: true, hours: true, qrPrintedAt: true },
        })
      : null;
    const [g, plans, members, routines, branches] = await Promise.all([
      this.prisma.gym.findUniqueOrThrow({ where: { id: gym.gymId }, select: { name: true, phone: true, hours: true } }),
      this.prisma.gymPlan.count({ where: { gymId: gym.gymId, active: true } }),
      // "Por revisar" (reviewNotes) no cuenta: el paso se completa con clientes reales.
      this.prisma.gymMember.count({ where: { gymId: gym.gymId, deletedAt: null, reviewNotes: null, ...(branch && { branchId: branch.id }) } }),
      this.prisma.gymRoutine.count({ where: { gymId: gym.gymId, isTemplate: true, archivedAt: null } }),
      // Cada sede activa imprime su propio QR; una sede nueva sin imprimir reabre este paso.
      this.prisma.gymBranch.findMany({ where: { gymId: gym.gymId, active: true }, select: { id: true, qrPrintedAt: true }, orderBy: { createdAt: 'asc' } }),
    ]);
    // "Datos" y "QR": de la sede si se pidió una; si no, del gimnasio / todas las sedes.
    const infoDone = branch ? Boolean(branch.phone && branch.hours) : Boolean(g.phone && g.hours);
    const pendingQr = branch ? (branch.qrPrintedAt ? null : branch) : branches.find((b) => !b.qrPrintedAt);
    const steps = [
      { key: 'login', done: true },
      { key: 'info', done: infoDone },
      { key: 'plans', done: plans > 0 },
      { key: 'members', done: members > 0 },
      { key: 'routine', done: routines > 0 },
      { key: 'qr', done: !pendingQr, branchId: pendingQr?.id },
    ];
    const done = steps.filter((s) => s.done).length;
    return { steps, done, total: steps.length, complete: done === steps.length };
  }

  async markQrPrinted(gym: GymContext, branchId: string) {
    const b = await this.prisma.gymBranch.findFirst({ where: { id: branchId, gymId: gym.gymId }, select: { id: true } });
    if (!b) throw new NotFoundException('Esa sede no existe');
    await this.prisma.gymBranch.update({ where: { id: branchId }, data: { qrPrintedAt: new Date() } });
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
    void this.audit.log(gym.gymId, gym.email, 'board', 'qr.rotate');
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
    void this.audit.log(gym.gymId, gym.email, 'board', 'staff.reactivate', { email: s.email });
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
    void this.audit.log(gym.gymId, gym.email, 'board', 'staff.add', { email, role: input.role });
    return { id: s.id };
  }

  async changeRole(gym: GymContext, id: string, role: GymStaffRole) {
    const s = await this.mustOwnStaff(gym, id);
    // Cambiar el rol de un dueño, o dar el de dueño, es cosa de dueños.
    this.assertCanGrant(gym, role);
    if (s.role === 'OWNER' && gym.role !== 'OWNER') throw new ForbiddenException('Solo un dueño puede cambiar a otro dueño');
    if (s.role === 'OWNER' && role !== 'OWNER') await this.assertNotLastOwner(gym);
    await this.prisma.gymStaff.update({ where: { id }, data: { role } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'staff.role', { email: s.email, role });
    return { ok: true };
  }

  /** El dueño decide qué puede hacer cada persona. El dueño siempre conserva todo. */
  async setStaffPermissions(gym: GymContext, id: string, permissions: string[]) {
    const s = await this.mustOwnStaff(gym, id);
    if (s.role === 'OWNER') throw new ForbiddenException('El dueño siempre tiene todos los permisos');
    if (gym.role !== 'OWNER' && s.role !== 'TRAINER') throw new ForbiddenException('Solo un dueño puede cambiar los permisos de este cargo');
    await this.prisma.gymStaff.update({ where: { id }, data: { permissions } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'staff.permissions', { email: s.email });
    return { ok: true };
  }

  async removeStaff(gym: GymContext, id: string) {
    const s = await this.mustOwnStaff(gym, id);
    if (gym.role !== 'OWNER' && s.role !== 'TRAINER') throw new ForbiddenException('El encargado solo desactiva a entrenadores');
    if (s.role === 'OWNER') await this.assertNotLastOwner(gym);
    await this.prisma.gymStaff.update({ where: { id }, data: { removedAt: new Date() } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'staff.remove', { email: s.email, staffId: id });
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

  /**
   * Acceso directo (igual que el dueño dando acceso a su equipo, ver
   * GymInvitesService.createAccess): Recallyah inventa correo+contraseña del
   * dueño y los muestra UNA vez en el backoffice para pasarlos a mano. La
   * cuenta nace con `mustChangePassword`, así que el panel lo obliga a
   * cambiarla antes de ver nada. Si el correo ya tenía cuenta de Recallyah
   * (p. ej. ya usaba la app), no se toca su contraseña: solo se le da acceso.
   */
  async createGym(input: GymInfoInput & { ownerEmail: string; timezone?: string }, actorEmail: string) {
    const ownerEmail = input.ownerEmail.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: ownerEmail }, select: { id: true } });
    const password = existing ? null : easyPassword();
    const g = await this.prisma.$transaction(async (tx) => {
      const gym = await tx.gym.create({ data: this.gymSeed(input), select: { id: true, name: true } });
      if (!existing) {
        await tx.user.create({
          data: {
            email: ownerEmail,
            passwordHash: await bcrypt.hash(password!, BCRYPT_ROUNDS),
            name: input.ownerName?.trim() || null,
            emailVerified: true,
            emailVerifiedAt: new Date(),
            mustChangePassword: true,
            characterId: NOTIF_CHARACTERS[Math.floor(Math.random() * NOTIF_CHARACTERS.length)],
          },
        });
      }
      await tx.gymStaff.create({
        data: { gymId: gym.id, email: ownerEmail, name: input.ownerName?.trim() || null, role: 'OWNER', permissions: Prisma.JsonNull },
      });
      return gym;
    });
    void this.audit.log(g.id, actorEmail, 'admin', 'gym.create', { ownerEmail });
    this.invalidatePlatformCache();
    return { ...g, email: ownerEmail, password, existingAccount: Boolean(existing) };
  }

  /**
   * Contraseña perdida: Recallyah genera otra temporal para el dueño (se muestra
   * una vez en el backoffice, vuelve a pedir cambiarla y cierra sus sesiones).
   * Pisa la contraseña actual del dueño, tenga o no ya una propia: la confirmación
   * del backoffice lo avisa.
   */
  async resetOwnerPassword(gymId: string, actorEmail: string) {
    const owner = await this.prisma.gymStaff.findFirst({
      where: { gymId, role: 'OWNER' },
      orderBy: { createdAt: 'asc' },
      select: { email: true },
    });
    if (!owner) throw new NotFoundException('Este gimnasio no tiene dueño.');
    const user = await this.prisma.user.findUnique({ where: { email: owner.email }, select: { id: true } });
    if (!user) throw new NotFoundException('El dueño no tiene cuenta de Recallyah.');
    const password = easyPassword();
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS), tokenVersion: { increment: 1 }, mustChangePassword: true },
    });
    void this.audit.log(gymId, actorEmail, 'admin', 'gym.owner-password-reset', { ownerEmail: owner.email });
    return { email: owner.email, password };
  }

  /**
   * El gimnasio cambió su color: la etiqueta "gym" de quienes ya tienen sus rutinas en la app
   * (las carpetas) toma el color nuevo. Se hace cuenta por cuenta: el color es único por
   * cuenta, y si esa persona ya usa ese color en otra etiqueta se deja el que tenía.
   */
  async syncGymTagColor(gymId: string, color: string): Promise<number> {
    const reds = await this.prisma.gymProRedemption.findMany({ where: { gymId, usedRoutines: true }, select: { userId: true } });
    let n = 0;
    for (const userId of new Set(reds.map((r) => r.userId))) {
      try {
        const r = await this.prisma.tag.updateMany({ where: { userId, name: 'gym', color: { not: color } }, data: { color } });
        n += r.count;
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      }
    }
    return n;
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
    this.invalidatePlatformCache();
    return g;
  }

  // Una sola lectura de `gym_members` (directa + por sede) para las dos vistas
  // del backoffice que la necesitan: el listado de seguimiento (listGymsForAdmin)
  // y el panel de plataforma (GymPlatformService.board). Antes cada uno hacía su
  // propio `findMany` de gyms+socios por separado — se leía la misma tabla dos
  // veces en el mismo request.
  private async fetchGymsForAdmin() {
    return this.prisma.gym.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        staff: { where: { removedAt: null }, select: { email: true, name: true, role: true } },
        branches: {
          orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
          include: {
            members: { where: { deletedAt: null }, select: { email: true, inbody: true, leaveDate: true, deletedAt: true } },
          },
        },
        members: { where: { deletedAt: null }, select: { leaveDate: true, deletedAt: true } },
        platformPayments: { orderBy: { createdAt: 'desc' }, take: 1, select: { amount: true, createdAt: true } },
        _count: { select: { plans: { where: { active: true } }, routines: { where: { isTemplate: true, archivedAt: null } } } },
      },
    });
  }

  // Panel de solo-lectura (Admin/Board): no necesita el dato al segundo, así
  // que una lectura sirve para cualquiera que entre dentro de esta ventana —
  // en vez de recalcular gyms+socios en cada click del sidebar. Si la consulta
  // falla, se limpia para que el siguiente intento vuelva a consultar (no se
  // cachea un error).
  private static readonly PLATFORM_CACHE_MS = 45_000;
  private platformCache: { expiresAt: number; promise: ReturnType<GymSettingsService['loadGymsForPlatform']> } | null = null;

  async gymsForPlatform(today: (tz: string) => string) {
    const now = Date.now();
    if (!this.platformCache || this.platformCache.expiresAt < now) {
      const promise = this.loadGymsForPlatform(today);
      const entry = { expiresAt: now + GymSettingsService.PLATFORM_CACHE_MS, promise };
      this.platformCache = entry;
      promise.catch(() => {
        if (this.platformCache === entry) this.platformCache = null;
      });
    }
    return this.platformCache.promise;
  }

  // Las acciones del propio Admin (alta de gym, cobro, plan de sede, activar/
  // desactivar…) sí deben verse de inmediato — no tiene sentido que quien acaba
  // de cobrar vea el estado viejo por los próximos 45s. Lo que SÍ queda cubierto
  // solo por el límite de tiempo es lo que cambia desde Board (altas/bajas de
  // socios de cada gym): invalidar ahí uno por uno sería repetir el mismo riesgo
  // de "olvidarse de un lugar" que tienen los contadores guardados.
  invalidatePlatformCache() {
    this.platformCache = null;
  }

  /**
   * Seguimiento de gimnasios para el backoffice (etapa de cobro, puesta en
   * marcha y contacto) + los datos crudos que necesita el panel de plataforma
   * (sedes, manager, pagos y socios por sede) — de la MISMA lectura.
   */
  private async loadGymsForPlatform(today: (tz: string) => string) {
    const raw = await this.fetchGymsForAdmin();
    const base = raw.map((g) => {
      const day = today(g.timezone);
      const active = g.members.filter((m) => isActiveMember(m, day)).length;
      const activeBranches = g.branches.filter((b) => b.active).length;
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
        branches: activeBranches,
        plan: planTier(active),
        setup: { stage: setupStage(g, done, steps.length), done, total: steps.length },
        billing: { ...bill, paidUntil: g.paidUntil ? dayKey(g.paidUntil) : null },
        adminNotes: g.adminNotes,
        createdAt: g.createdAt,
        disabledAt: g.disabledAt,
        qrToken: g.qrToken,
      };
    });
    return { base, raw };
  }

  /** Seguimiento de gimnasios para el backoffice: etapa de cobro, puesta en marcha y contacto. */
  async listGymsForAdmin(today: (tz: string) => string) {
    return (await this.gymsForPlatform(today)).base;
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

  /** Sesiones del Board de un gym (quién entró, cuándo, desde dónde) para la pantalla "Sesiones" del backoffice. */
  async sessionsForAdmin(gymId: string, limit = 100) {
    const exists = await this.prisma.gym.count({ where: { id: gymId } });
    if (!exists) throw new NotFoundException('Gimnasio no encontrado');
    const rows = await this.prisma.gymLoginEvent.findMany({
      where: { gymId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { staff: { select: { name: true, email: true, role: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      staffName: r.staff.name,
      staffEmail: r.staff.email,
      role: r.staff.role,
      ip: r.ip,
      userAgent: r.userAgent,
      createdAt: r.createdAt,
    }));
  }

  /** Recallyah anota hasta cuándo pagó el gimnasio y sus notas de seguimiento. */
  async setBilling(gymId: string, input: { paidUntil?: string | null; adminNotes?: string | null }, actorEmail: string) {
    const exists = await this.prisma.gym.count({ where: { id: gymId } });
    if (!exists) throw new NotFoundException('Gimnasio no encontrado');
    await this.prisma.gym.update({
      where: { id: gymId },
      data: {
        ...(input.paidUntil !== undefined && { paidUntil: input.paidUntil ? new Date(`${input.paidUntil}T12:00:00.000Z`) : null }),
        ...(input.adminNotes !== undefined && { adminNotes: input.adminNotes?.trim() || null }),
      },
    });
    void this.audit.log(gymId, actorEmail, 'admin', 'gym.billing', { paidUntil: input.paidUntil ?? null });
    this.invalidatePlatformCache();
    return { ok: true };
  }

  /** Recallyah imprime el QR por el gimnasio: mismo paso de la guía que marca el gym al imprimirlo él mismo. */
  async markQrPrintedAdmin(gymId: string, actorEmail: string) {
    const main = await this.prisma.gymBranch.findFirst({ where: { gymId, isMain: true }, select: { id: true } });
    if (!main) throw new NotFoundException('Gimnasio no encontrado');
    await this.prisma.gymBranch.update({ where: { id: main.id }, data: { qrPrintedAt: new Date() } });
    void this.audit.log(gymId, actorEmail, 'admin', 'qr.print');
    this.invalidatePlatformCache();
    return { ok: true };
  }

  /** Revocar el QR de un gym (lo hace Recallyah, no el gym). */
  async rotateQrFor(gymId: string, actorEmail: string) {
    const qrToken = newQrToken();
    const res = await this.prisma.gym.updateMany({ where: { id: gymId }, data: { qrToken } });
    if (res.count !== 1) throw new NotFoundException('Gimnasio no encontrado');
    await this.prisma.gymBranch.updateMany({ where: { gymId, isMain: true }, data: { qrToken } });
    void this.audit.log(gymId, actorEmail, 'admin', 'qr.rotate');
    this.invalidatePlatformCache();
    return { ok: true };
  }

  async setGymDisabled(id: string, disabled: boolean, actorEmail: string) {
    const res = await this.prisma.gym.updateMany({ where: { id }, data: { disabledAt: disabled ? new Date() : null } });
    if (res.count !== 1) throw new NotFoundException('Gimnasio no encontrado');
    void this.audit.log(id, actorEmail, 'admin', disabled ? 'gym.disable' : 'gym.enable');
    this.invalidatePlatformCache();
    return { ok: true };
  }

  /** Precio founder vs. normal: lo decide Recallyah a mano, no por fecha de alta. */
  async setFounder(id: string, founder: boolean, actorEmail: string) {
    const res = await this.prisma.gym.updateMany({ where: { id }, data: { isFounder: founder } });
    if (res.count !== 1) throw new NotFoundException('Gimnasio no encontrado');
    void this.audit.log(id, actorEmail, 'admin', founder ? 'gym.founder.on' : 'gym.founder.off');
    this.invalidatePlatformCache();
    return { ok: true };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  // ── Solicitudes de mejora (Perfil → Solicitudes del Board → backoffice) ─────

  /** El gimnasio manda una carta pidiendo una mejora. Se guarda y llega al backoffice. */
  async submitImprovement(gym: GymContext, input: { category: string; message: string }) {
    const category = (IMPROVEMENT_CATEGORIES as readonly string[]).includes(input.category) ? input.category : 'otro';
    const message = (input.message ?? '').trim();
    if (message.length < 10) throw new BadRequestException('Escriba un poco más para que se entienda la solicitud.');
    const row = await this.prisma.gymImprovementRequest.create({
      data: { gymId: gym.gymId, authorEmail: gym.email, category, message: message.slice(0, 4000) },
      select: { id: true },
    });
    void this.audit.log(gym.gymId, gym.email, 'board', 'improvement.request', { category });
    return { id: row.id };
  }

  /** Las cartas que este gimnasio ya mandó, para su propio historial en el Board. */
  async listImprovements(gym: GymContext) {
    const rows = await this.prisma.gymImprovementRequest.findMany({
      where: { gymId: gym.gymId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => ({ id: r.id, category: r.category, message: r.message, status: r.status, createdAt: r.createdAt }));
  }

  /** Backoffice: todas las cartas con el gimnasio que las mandó (filtradas por región). */
  async listImprovementsForAdmin(region: string | null) {
    const rows = await this.prisma.gymImprovementRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: { gym: { select: { id: true, name: true, country: true } } },
    });
    return rows
      .filter((r) => !region || r.gym.country === region)
      .map((r) => ({
        id: r.id,
        gymId: r.gym.id,
        gymName: r.gym.name,
        country: r.gym.country,
        category: r.category,
        message: r.message,
        status: r.status,
        authorEmail: r.authorEmail,
        createdAt: r.createdAt,
        readAt: r.readAt,
      }));
  }

  /** Backoffice: marca una carta como leída (read) o atendida (done). */
  async setImprovementStatus(id: string, status: string, region: string | null) {
    const row = await this.prisma.gymImprovementRequest.findUnique({
      where: { id },
      include: { gym: { select: { country: true } } },
    });
    if (!row) throw new NotFoundException('Solicitud no encontrada');
    if (region && row.gym.country !== region) throw new ForbiddenException('Esa solicitud es de otro país');
    const next = (IMPROVEMENT_STATUSES as readonly string[]).includes(status) ? status : 'read';
    await this.prisma.gymImprovementRequest.update({
      where: { id },
      data: { status: next, readAt: next === 'open' ? null : (row.readAt ?? new Date()) },
    });
    return { ok: true as const };
  }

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
