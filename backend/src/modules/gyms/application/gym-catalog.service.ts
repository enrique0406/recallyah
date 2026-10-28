import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { GymPlanDuration } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { monthlyEquivalent, planTier } from '../domain/membership';
import { newQrToken } from '../domain/qr';

export interface BranchInput {
  name: string;
  address?: string | null;
  phone?: string | null;
  hours?: string | null;
  managerName?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  reference?: string | null;
  services?: string[] | null;
  schedule?: Record<string, unknown> | null;
  active?: boolean;
}

export interface PlanInput {
  name: string;
  duration: GymPlanDuration;
  price: number;
  kind?: string;
  offerPrice?: number | null;
  offerUntil?: string | null;
  branchId?: string | null;
  active?: boolean;
}

const PLAN_KINDS = ['individual', 'pareja', 'familiar', 'estudiante', 'otro'];
/** Normaliza la oferta: solo vale si hay precio promocional; el resto se limpia. */
function offerData(input: PlanInput): { offerPrice: number | null; offerUntil: Date | null } {
  if (input.offerPrice == null || input.offerPrice < 0) return { offerPrice: null, offerUntil: null };
  const until = input.offerUntil ? new Date(input.offerUntil) : null;
  return { offerPrice: input.offerPrice, offerUntil: until && !isNaN(until.getTime()) ? until : null };
}
const planKind = (k?: string) => (k && PLAN_KINDS.includes(k) ? k : 'individual');

const opt = (s?: string | null) => (s && s.trim() ? s.trim() : null);

// Sedes y planes de membresía del gym. Todo filtra por el gymId de la sesión.
@Injectable()
export class GymCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Sedes ─────────────────────────────────────────────────────────────────

  async branches(gym: GymContext) {
    const rows = await this.prisma.gymBranch.findMany({
      where: { gymId: gym.gymId },
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
      include: { _count: { select: { members: { where: { deletedAt: null } } } } },
    });
    return rows.map((b) => ({
      id: b.id,
      name: b.name,
      address: b.address,
      phone: b.phone,
      hours: b.hours,
      managerName: b.managerName,
      email: b.email,
      whatsapp: b.whatsapp,
      reference: b.reference,
      services: (b.services as string[] | null) ?? [],
      schedule: b.schedule,
      qrToken: b.qrToken,
      qrPrintedAt: b.qrPrintedAt,
      // Plan de Recallyah que eligió el dueño; `suggestedPlan` es el que cubre a sus clientes de hoy.
      plan: b.plan,
      suggestedPlan: planTier(b._count.members),
      isMain: b.isMain,
      active: b.active,
      members: b._count.members,
    }));
  }

  async createBranch(gym: GymContext, input: BranchInput) {
    const b = await this.prisma.gymBranch.create({
      data: {
        gymId: gym.gymId,
        qrToken: newQrToken(),
        name: input.name.trim(),
        address: opt(input.address),
        phone: opt(input.phone),
        hours: opt(input.hours),
        managerName: opt(input.managerName),
        email: opt(input.email)?.toLowerCase() ?? null,
        whatsapp: opt(input.whatsapp),
        reference: opt(input.reference),
        services: input.services?.length ? input.services : Prisma.JsonNull,
        schedule: (input.schedule as Prisma.InputJsonObject | null | undefined) ?? Prisma.JsonNull,
      },
      select: { id: true },
    });
    return b;
  }

  async setBranchPlan(gym: GymContext, id: string, plan: 'S' | 'M' | 'L') {
    await this.mustOwnBranch(gym, id);
    await this.prisma.gymBranch.update({ where: { id }, data: { plan } });
    return { ok: true };
  }

  async updateBranch(gym: GymContext, id: string, input: BranchInput) {
    const b = await this.mustOwnBranch(gym, id);
    if (b.isMain && input.active === false) throw new BadRequestException('La sede principal no se puede desactivar');
    await this.prisma.gymBranch.update({
      where: { id },
      data: {
        name: input.name.trim(),
        address: opt(input.address),
        phone: opt(input.phone),
        hours: opt(input.hours),
        managerName: opt(input.managerName),
        email: opt(input.email)?.toLowerCase() ?? null,
        whatsapp: opt(input.whatsapp),
        reference: opt(input.reference),
        services: input.services?.length ? input.services : Prisma.JsonNull,
        schedule: (input.schedule as Prisma.InputJsonObject | null | undefined) ?? Prisma.JsonNull,
        ...(input.active !== undefined && { active: input.active }),
      },
    });
    // La sede principal ES el gimnasio: su nombre, dirección, teléfono y horario son los del gimnasio.
    if (b.isMain) {
      await this.prisma.gym.update({
        where: { id: gym.gymId },
        data: { name: input.name.trim(), location: opt(input.address), phone: opt(input.phone), hours: opt(input.hours), email: opt(input.email)?.toLowerCase() ?? null },
      });
    }
    return { ok: true };
  }

  // ── Planes ────────────────────────────────────────────────────────────────

  async plans(gym: GymContext) {
    const rows = await this.prisma.gymPlan.findMany({
      where: { gymId: gym.gymId },
      orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
      include: {
        branch: { select: { name: true } },
        _count: { select: { members: { where: { deletedAt: null } } } },
      },
    });
    const today = new Date();
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      duration: p.duration,
      price: p.price,
      kind: p.kind,
      offerPrice: p.offerPrice,
      offerUntil: p.offerUntil ? p.offerUntil.toISOString() : null,
      // La oferta sigue vigente si no venció (sin fecha = mientras el plan esté activo).
      offerActive: p.offerPrice != null && (!p.offerUntil || p.offerUntil >= today),
      active: p.active,
      branchId: p.branchId,
      branchName: p.branch?.name ?? null,
      members: p._count.members,
    }));
  }

  async createPlan(gym: GymContext, input: PlanInput) {
    await this.checkBranch(gym, input.branchId);
    const offer = offerData(input);
    return this.prisma.gymPlan.create({
      data: {
        gymId: gym.gymId,
        name: input.name.trim(),
        duration: input.duration,
        price: input.price,
        kind: planKind(input.kind),
        offerPrice: offer.offerPrice,
        offerUntil: offer.offerUntil,
        branchId: input.branchId || null,
      },
      select: { id: true },
    });
  }

  async updatePlan(gym: GymContext, id: string, input: PlanInput) {
    await this.mustOwnPlan(gym, id);
    await this.checkBranch(gym, input.branchId);
    const offer = offerData(input);
    await this.prisma.gymPlan.update({
      where: { id },
      data: {
        name: input.name.trim(),
        duration: input.duration,
        price: input.price,
        kind: planKind(input.kind),
        offerPrice: offer.offerPrice,
        offerUntil: offer.offerUntil,
        branchId: input.branchId || null,
        ...(input.active !== undefined && { active: input.active }),
      },
    });
    return { ok: true };
  }

  /** Un plan con socios no se borra: se desactiva (deja de ofrecerse). */
  async removePlan(gym: GymContext, id: string) {
    await this.mustOwnPlan(gym, id);
    const members = await this.prisma.gymMember.count({ where: { planId: id, deletedAt: null } });
    if (members > 0) {
      await this.prisma.gymPlan.update({ where: { id }, data: { active: false } });
      return { ok: true, deactivated: true };
    }
    await this.prisma.gymPlan.delete({ where: { id } });
    return { ok: true, deactivated: false };
  }

  /** Ingreso esperado del mes: suma de los planes de los socios activos (referencia). */
  expectedIncome(members: Array<{ plan: { price: number; duration: GymPlanDuration } | null }>): number {
    return members.reduce((sum, m) => sum + (m.plan ? monthlyEquivalent(m.plan.price, m.plan.duration) : 0), 0);
  }

  // ── Interno ───────────────────────────────────────────────────────────────

  private async mustOwnBranch(gym: GymContext, id: string) {
    const b = await this.prisma.gymBranch.findFirst({ where: { id, gymId: gym.gymId } });
    if (!b) throw new NotFoundException('Sede no encontrada');
    return b;
  }

  private async mustOwnPlan(gym: GymContext, id: string) {
    const p = await this.prisma.gymPlan.findFirst({ where: { id, gymId: gym.gymId } });
    if (!p) throw new NotFoundException('Plan no encontrado');
    return p;
  }

  private async checkBranch(gym: GymContext, branchId?: string | null) {
    if (branchId) await this.mustOwnBranch(gym, branchId);
  }
}
