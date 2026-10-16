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
import { permissionsOf } from '../domain/permissions';
import { DEFAULT_EXERCISES, DEFAULT_QUESTIONS } from '../domain/defaults';

export interface GymInfoInput {
  name: string;
  location?: string | null;
  ownerName?: string | null;
  ownerPhone?: string | null;
  managerName?: string | null;
  managerPhone?: string | null;
  monthlyFee?: number | null;
}

export function newQrToken(): string {
  return randomBytes(24).toString('base64url');
}

// "Mi gimnasio": datos del gym, QR, personal y plan. También el alta de gyms
// (la hace el backoffice de Recallyah, no el gym).
@Injectable()
export class GymSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Gyms donde el usuario de la sesión es personal activo (selector del panel). */
  async myGyms(email: string) {
    const rows = await this.prisma.gymStaff.findMany({
      where: { email: email.trim().toLowerCase(), removedAt: null, gym: { disabledAt: null } },
      select: { role: true, gym: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.gym.id,
      name: r.gym.name,
      role: r.role,
      permissions: permissionsOf(r.role),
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
        ...(input.monthlyFee !== undefined && { monthlyFee: input.monthlyFee }),
      },
    });
    return { ok: true };
  }

  /** Revocar el QR = generar uno nuevo. El impreso deja de funcionar. */
  async rotateQr(gym: GymContext) {
    const qrToken = newQrToken();
    await this.prisma.gym.update({ where: { id: gym.gymId }, data: { qrToken } });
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

  async staff(gym: GymContext) {
    const rows = await this.prisma.gymStaff.findMany({
      where: { gymId: gym.gymId, removedAt: null },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((s) => ({ id: s.id, email: s.email, name: s.name, role: s.role, isMe: s.email === gym.email }));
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

  async removeStaff(gym: GymContext, id: string) {
    const s = await this.mustOwnStaff(gym, id);
    if (s.role === 'OWNER') await this.assertNotLastOwner(gym);
    await this.prisma.gymStaff.update({ where: { id }, data: { removedAt: new Date() } });
    return { ok: true };
  }

  // ── Alta de gyms (backoffice de Recallyah) ────────────────────────────────

  async createGym(input: GymInfoInput & { ownerEmail: string; timezone?: string }) {
    const g = await this.prisma.gym.create({
      data: {
        name: input.name.trim(),
        location: input.location?.trim() || null,
        ownerName: input.ownerName?.trim() || null,
        ownerPhone: input.ownerPhone?.trim() || null,
        timezone: input.timezone || 'America/Costa_Rica',
        qrToken: newQrToken(),
        staff: { create: { email: input.ownerEmail.trim().toLowerCase(), name: input.ownerName?.trim() || null, role: 'OWNER' } },
        exercises: { create: DEFAULT_EXERCISES.map((e) => ({ ...e })) },
        questions: {
          create: DEFAULT_QUESTIONS.map((q, order) => ({
            text: q.text,
            type: q.type,
            options: q.options ?? undefined,
            order,
          })),
        },
      },
      select: { id: true, name: true },
    });
    return g;
  }

  async listGymsForAdmin(today: (tz: string) => string) {
    const gyms = await this.prisma.gym.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        staff: { where: { removedAt: null, role: 'OWNER' }, select: { email: true } },
        members: { where: { deletedAt: null }, select: { leaveDate: true, deletedAt: true } },
      },
    });
    return gyms.map((g) => {
      const active = g.members.filter((m) => isActiveMember(m, today(g.timezone))).length;
      return {
        id: g.id,
        name: g.name,
        location: g.location,
        owners: g.staff.map((s) => s.email),
        activeMembers: active,
        plan: planTier(active),
        createdAt: g.createdAt,
        disabledAt: g.disabledAt,
      };
    });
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
