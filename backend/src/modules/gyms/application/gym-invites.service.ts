import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { GymStaffRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { EmailService } from '../../../email/email.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { easyPassword } from '../domain/easy-password';
import { staffCapacity } from '../domain/staff-capacity';

const BCRYPT_ROUNDS = 12;
const INVITE_DAYS = 7;
const NOTIF_CHARACTERS = ['blue', 'purple', 'green', 'pink', 'yellow'] as const;
const INVALID = 'La invitación no es válida o ya venció. Pida una nueva.';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

// Invitaciones al panel: no hay registro público. Recallyah invita al dueño al
// crear el gym; el dueño invita a su equipo. El enlace es de un solo uso y vence.
@Injectable()
export class GymInvitesService {
  private readonly logger = new Logger('GymInvites');

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  // ── Desde el panel (dueño / encargado) ────────────────────────────────────

  async list(gym: GymContext) {
    const rows = await this.prisma.gymInvite.findMany({
      where: { gymId: gym.gymId, acceptedAt: null, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const now = new Date();
    return rows.map((i) => ({ id: i.id, email: i.email, name: i.name, role: i.role, expiresAt: i.expiresAt, expired: i.expiresAt < now }));
  }

  async invite(gym: GymContext, input: { email: string; name?: string | null; role: GymStaffRole; branchId?: string | null; permissions?: string[] | null; confirmExtra?: boolean }) {
    // El encargado solo invita entrenadores; el resto es cosa del dueño.
    if (gym.role !== 'OWNER' && input.role !== 'TRAINER') throw new ForbiddenException('Solo un dueño puede invitar a este cargo');
    const email = input.email.trim().toLowerCase();
    const staff = await this.prisma.gymStaff.findUnique({ where: { gymId_email: { gymId: gym.gymId, email } } });
    if (staff && !staff.removedAt) throw new ConflictException('Esa persona ya es parte del equipo');
    await this.assertCapacityOrConfirm(gym.gymId, input.role, input.confirmExtra);
    return this.create(gym.gymId, { email, name: input.name, role: input.role, branchId: input.branchId, permissions: input.permissions, invitedBy: gym.email });
  }

  /**
   * Acceso directo: el dueño crea la cuenta de su empleado y le pasa la contraseña
   * que genera la app. Si el correo ya tiene cuenta de Recallyah, solo se le da
   * acceso al gimnasio y conserva su contraseña (nunca se toca la de otra persona).
   */
  async createAccess(gym: GymContext, input: { email: string; name?: string | null; role: GymStaffRole; branchId?: string | null; permissions?: string[] | null; confirmExtra?: boolean }) {
    if (gym.role !== 'OWNER' && input.role !== 'TRAINER') throw new ForbiddenException('Solo un dueño puede dar acceso a este cargo');
    if (input.role === 'OWNER' && gym.role !== 'OWNER') throw new ForbiddenException('Solo un dueño puede nombrar a otro dueño');
    const email = input.email.trim().toLowerCase();
    const name = input.name?.trim() || null;
    const current = await this.prisma.gymStaff.findUnique({ where: { gymId_email: { gymId: gym.gymId, email } } });
    if (current && !current.removedAt) throw new ConflictException('Esa persona ya es parte del equipo');
    await this.assertCapacityOrConfirm(gym.gymId, input.role, input.confirmExtra);
    if (input.branchId) {
      const b = await this.prisma.gymBranch.count({ where: { id: input.branchId, gymId: gym.gymId } });
      if (!b) throw new BadRequestException('Esa sede no existe');
    }
    const existing = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    const password = existing ? null : easyPassword();
    const perms = input.role === 'OWNER' ? Prisma.JsonNull : (input.permissions ?? Prisma.JsonNull);
    await this.prisma.$transaction(async (tx) => {
      if (!existing) {
        await tx.user.create({
          data: {
            email,
            passwordHash: await bcrypt.hash(password!, BCRYPT_ROUNDS),
            name,
            emailVerified: true,
            emailVerifiedAt: new Date(),
            characterId: NOTIF_CHARACTERS[Math.floor(Math.random() * NOTIF_CHARACTERS.length)],
          },
        });
      }
      await tx.gymStaff.upsert({
        where: { gymId_email: { gymId: gym.gymId, email } },
        create: { gymId: gym.gymId, email, name, role: input.role, branchId: input.branchId || null, permissions: perms },
        update: { name, role: input.role, branchId: input.branchId || null, permissions: perms, removedAt: null },
      });
      await tx.gymInvite.updateMany({ where: { gymId: gym.gymId, email, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    });
    const g = await this.prisma.gym.findUnique({ where: { id: gym.gymId }, select: { name: true } });
    return { email, name, gymName: g?.name ?? '', password, existingAccount: Boolean(existing) };
  }

  async resend(gym: GymContext, id: string) {
    const inv = await this.mustOwn(gym, id);
    await this.prisma.gymInvite.update({ where: { id }, data: { revokedAt: new Date() } });
    return this.create(gym.gymId, { email: inv.email, name: inv.name, role: inv.role, branchId: inv.branchId, permissions: inv.permissions as string[] | null, invitedBy: gym.email });
  }

  async revoke(gym: GymContext, id: string) {
    await this.mustOwn(gym, id);
    await this.prisma.gymInvite.update({ where: { id }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  // ── Públicas (el enlace del correo) ───────────────────────────────────────

  async preview(token: string) {
    const inv = await this.findValid(token);
    const user = await this.prisma.user.findUnique({ where: { email: inv.email }, select: { id: true } });
    return { gymName: inv.gym.name, email: inv.email, name: inv.name, role: inv.role, hasAccount: Boolean(user) };
  }

  async accept(token: string, input: { password?: string; name?: string }) {
    const inv = await this.findValid(token);
    const existing = await this.prisma.user.findUnique({ where: { email: inv.email }, select: { id: true } });
    if (!existing && (!input.password || input.password.length < 8)) {
      throw new BadRequestException('Escriba una contraseña de al menos 8 caracteres.');
    }
    const name = input.name?.trim() || inv.name || null;
    await this.prisma.$transaction(async (tx) => {
      // Cuenta nueva: el enlace llegó a su correo, así que ya queda verificado.
      // Cuenta existente: no se toca su contraseña.
      if (!existing) {
        await tx.user.create({
          data: {
            email: inv.email,
            passwordHash: await bcrypt.hash(input.password!, BCRYPT_ROUNDS),
            name,
            emailVerified: true,
            emailVerifiedAt: new Date(),
            characterId: NOTIF_CHARACTERS[Math.floor(Math.random() * NOTIF_CHARACTERS.length)],
          },
        });
      }
      await tx.gymStaff.upsert({
        where: { gymId_email: { gymId: inv.gymId, email: inv.email } },
        create: { gymId: inv.gymId, email: inv.email, name, role: inv.role, branchId: inv.branchId, permissions: inv.permissions ?? Prisma.JsonNull },
        update: { name, role: inv.role, branchId: inv.branchId, permissions: inv.permissions ?? Prisma.JsonNull, removedAt: null },
      });
      await tx.gymInvite.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
      await tx.gymInvite.updateMany({
        where: { gymId: inv.gymId, email: inv.email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return { email: inv.email, gymName: inv.gym.name, createdAccount: !existing };
  }

  // ── Cupo de personal (encargados/entrenadores) por plan ───────────────────

  /** Si agregar este cargo pasa el cupo del plan y no viene `confirmExtra`, avisa (409) antes de crear nada. */
  private async assertCapacityOrConfirm(gymId: string, role: GymStaffRole, confirmExtra?: boolean): Promise<void> {
    if (role !== 'MANAGER' && role !== 'TRAINER') return; // el dueño y los entrenadores... el dueño no tiene cupo
    const [gym, branches, staff] = await Promise.all([
      this.prisma.gym.findUnique({ where: { id: gymId }, select: { currency: true } }),
      this.prisma.gymBranch.findMany({ where: { gymId, active: true }, select: { plan: true } }),
      this.prisma.gymStaff.findMany({ where: { gymId, removedAt: null }, select: { role: true } }),
    ]);
    const codes = [...new Set(branches.map((b) => b.plan))];
    const plans = await this.prisma.gymPlatformPlan.findMany({ where: { code: { in: codes } } });
    const byCode = new Map(plans.map((p) => [p.code, p]));
    const caps = branches.map((b) => byCode.get(b.plan) ?? { maxManagers: null, maxTrainers: null });
    const used = {
      managers: staff.filter((s) => s.role === 'MANAGER').length,
      trainers: staff.filter((s) => s.role === 'TRAINER').length,
    };
    const cap = staffCapacity(caps, used, gym?.currency ?? 'CRC');
    const slot = role === 'MANAGER' ? cap.managers : cap.trainers;
    const overCap = slot.cap != null && slot.used >= slot.cap;
    if (overCap && !confirmExtra) {
      const cargo = role === 'MANAGER' ? 'encargados' : 'entrenadores';
      throw new ConflictException({
        code: 'extra-staff',
        message: `Ya tiene el cupo de ${cargo} lleno (${slot.cap}). Esta persona va a costar ${cap.extraFeePerPerson} ${gym?.currency ?? 'CRC'} extra al mes.`,
        fee: cap.extraFeePerPerson,
        currency: gym?.currency ?? 'CRC',
      });
    }
  }

  // ── Interno ───────────────────────────────────────────────────────────────

  /** Crea la invitación y manda el correo. También la usa el alta de gyms (dueño). */
  async create(gymId: string, input: { email: string; name?: string | null; role: GymStaffRole; branchId?: string | null; permissions?: string[] | null; invitedBy: string | null }) {
    const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { name: true } });
    if (!gym) throw new NotFoundException('Gimnasio no encontrado');
    // Una sola invitación viva por persona y gym.
    await this.prisma.gymInvite.updateMany({
      where: { gymId, email: input.email, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const token = randomBytes(32).toString('base64url');
    const inv = await this.prisma.gymInvite.create({
      data: {
        gymId,
        email: input.email,
        name: input.name?.trim() || null,
        role: input.role,
        branchId: input.branchId || null,
        permissions: input.permissions ?? Prisma.JsonNull,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
        invitedBy: input.invitedBy,
      },
    });
    const url = `${this.panelUrl()}/invitacion/${token}`;
    void this.email
      .sendTemplate('gym-invite', input.email, {
        NOMBRE: input.name?.trim() ?? '',
        GYM: gym.name,
        INVITE_URL: url,
        DIAS: String(INVITE_DAYS),
      })
      .catch((e) => this.logger.warn(`No se envió la invitación a ${input.email}: ${e}`));
    // En desarrollo (sin correos) el enlace vuelve en la respuesta para poder probar.
    const showLink = process.env.NODE_ENV !== 'production' && this.skipEmails();
    return { id: inv.id, ...(showLink ? { inviteUrl: url } : {}) };
  }

  private async findValid(token: string) {
    const inv = await this.prisma.gymInvite.findUnique({
      where: { tokenHash: hash(token) },
      include: { gym: { select: { name: true, disabledAt: true } } },
    });
    if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt < new Date() || inv.gym.disabledAt) {
      throw new BadRequestException(INVALID);
    }
    return inv;
  }

  private async mustOwn(gym: GymContext, id: string) {
    const inv = await this.prisma.gymInvite.findFirst({ where: { id, gymId: gym.gymId, acceptedAt: null, revokedAt: null } });
    if (!inv) throw new NotFoundException('Invitación no encontrada');
    if (gym.role !== 'OWNER' && inv.role !== 'TRAINER') throw new ForbiddenException('Solo un dueño puede cambiar esta invitación');
    return inv;
  }

  private panelUrl(): string {
    return (this.config.get<string>('PANEL_URL') ?? 'http://localhost:5191').replace(/\/$/, '');
  }

  private skipEmails(): boolean {
    const raw = this.config.get<string>('SKIP_EMAILS')?.trim().toLowerCase();
    return raw === '1' || raw === 'true';
  }
}
