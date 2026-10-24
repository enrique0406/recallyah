import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { GymSettingsService } from './gym-settings.service';
import { GymAuditService } from './gym-audit.service';
import { isActiveMember } from '../domain/membership';
import { dayKey } from '../domain/gym-billing';

type PlanInput = {
  code?: string;
  name?: string;
  maxMembers?: number | null;
  priceCrcFounder?: number;
  priceMxnFounder?: number;
  priceCrcNormal?: number;
  priceMxnNormal?: number;
  active?: boolean;
};

const addMonths = (iso: string, n: number): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
};

// Panel de gimnasios del backoffice: lo que Recallyah le cobra a cada gimnasio
// (planes por sede), los cobros registrados y la ficha completa de cada negocio.
@Injectable()
export class GymPlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: GymSettingsService,
    private readonly audit: GymAuditService,
  ) {}

  private priceOf(
    plan: { priceCrcFounder: number; priceMxnFounder: number; priceCrcNormal: number; priceMxnNormal: number } | undefined,
    currency: string,
    isFounder: boolean,
  ): number {
    if (!plan) return 0;
    if (isFounder) return currency === 'MXN' ? plan.priceMxnFounder : plan.priceCrcFounder;
    return currency === 'MXN' ? plan.priceMxnNormal : plan.priceCrcNormal;
  }

  async board(today: (tz: string) => string, opts: { region: string | null; money: boolean }) {
    const [{ base, raw }, plans] = await Promise.all([
      this.settings.gymsForPlatform(today),
      this.prisma.gymPlatformPlan.findMany({ orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }] }),
    ]);
    const planByCode = new Map(plans.map((p) => [p.code, p]));
    const extraById = new Map(raw.map((e) => [e.id, e]));

    // Adopción de la app: cuántos socios de cada gym tienen además cuenta de
    // Recallyah (mismo correo). Una sola consulta para todos los gyms — evita
    // N+1 contra `users` cuando hay muchos negocios.
    const activeByGym = new Map<string, { email: string; inbody: boolean }[]>();
    for (const g of base) {
      const e = extraById.get(g.id)!;
      const day = today(e.timezone);
      activeByGym.set(
        g.id,
        e.branches.flatMap((b) => b.members.filter((m) => isActiveMember(m, day))),
      );
    }
    const allActiveEmails = [...new Set([...activeByGym.values()].flat().map((m) => m.email))];
    const appEmails = allActiveEmails.length
      ? new Set(
          (
            await this.prisma.user.findMany({ where: { email: { in: allActiveEmails } }, select: { email: true } })
          ).map((u) => u.email),
        )
      : new Set<string>();

    const gyms = base
      .filter((g) => !opts.region || g.country === opts.region)
      .map((g) => {
        const e = extraById.get(g.id)!;
        const day = today(e.timezone);
        const branchList = e.branches.map((b) => ({
          id: b.id,
          name: b.name,
          address: b.address,
          plan: b.plan,
          isMain: b.isMain,
          active: b.active,
          activeMembers: b.members.filter((m) => isActiveMember(m, day)).length,
          price: opts.money ? this.priceOf(planByCode.get(b.plan), e.currency, e.isFounder) : null,
        }));
        const monthly = branchList.filter((b) => b.active).reduce((n, b) => n + (b.price ?? 0), 0);
        const activeMembersList = activeByGym.get(g.id) ?? [];
        return {
          ...g,
          currency: e.currency,
          isFounder: e.isFounder,
          manager: { name: e.managerName, phone: e.managerPhone, email: e.managerEmail },
          staff: e.staff,
          branchList,
          monthly: opts.money ? monthly : null,
          lastPayment: opts.money ? (e.platformPayments[0] ?? null) : null,
          // Salud del negocio: adopción de la app e InBody, para saber a quién ayudar a usar mejor el servicio.
          appUsers: activeMembersList.filter((m) => appEmails.has(m.email)).length,
          inbodyMembers: activeMembersList.filter((m) => m.inbody).length,
        };
      });

    const publicPlans = plans.map((p) => ({
      ...p,
      priceCrcFounder: opts.money ? p.priceCrcFounder : null,
      priceMxnFounder: opts.money ? p.priceMxnFounder : null,
      priceCrcNormal: opts.money ? p.priceCrcNormal : null,
      priceMxnNormal: opts.money ? p.priceMxnNormal : null,
    }));

    let money: null | {
      collected: Record<string, number>;
      collectedThisMonth: Record<string, number>;
      payments: { id: string; gymId: string; gymName: string; amount: number; currency: string; months: number; note: string | null; newPaidUntil: string; createdAt: Date; by: string }[];
    } = null;
    if (opts.money) {
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);
      // Los totales los suma la base de datos (groupBy), no traer cada fila a
      // memoria: esta tabla solo crece (un cobro más por gym cada mes, para
      // siempre). El detalle sí se limita a los últimos 200 para la lista.
      const [collectedRows, collectedThisMonthRows, rows] = await Promise.all([
        this.prisma.gymPlatformPayment.groupBy({ by: ['currency'], _sum: { amount: true } }),
        this.prisma.gymPlatformPayment.groupBy({
          by: ['currency'],
          where: { createdAt: { gte: monthStart } },
          _sum: { amount: true },
        }),
        this.prisma.gymPlatformPayment.findMany({
          orderBy: { createdAt: 'desc' },
          take: 200,
          include: { gym: { select: { name: true } } },
        }),
      ]);
      const collected: Record<string, number> = {};
      for (const r of collectedRows) collected[r.currency] = r._sum.amount ?? 0;
      const collectedThisMonth: Record<string, number> = {};
      for (const r of collectedThisMonthRows) collectedThisMonth[r.currency] = r._sum.amount ?? 0;
      money = {
        collected,
        collectedThisMonth,
        payments: rows.map((r) => ({
          id: r.id,
          gymId: r.gymId,
          gymName: r.gym.name,
          amount: r.amount,
          currency: r.currency,
          months: r.months,
          note: r.note,
          newPaidUntil: dayKey(r.newPaidUntil),
          createdAt: r.createdAt,
          by: r.createdByEmail,
        })),
      };
    }
    return { plans: publicPlans, gyms, money };
  }

  // ── Catálogo de planes ────────────────────────────────────────────────────
  async createPlan(input: PlanInput) {
    const code = (input.code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{1,16}$/.test(code)) throw new BadRequestException('El código son letras o números, hasta 16.');
    if (!input.name?.trim()) throw new BadRequestException('Ponle un nombre al plan.');
    if (await this.prisma.gymPlatformPlan.findUnique({ where: { code } })) {
      throw new ConflictException('Ya existe un plan con ese código.');
    }
    const max = await this.prisma.gymPlatformPlan.aggregate({ _max: { sort: true } });
    return this.prisma.gymPlatformPlan.create({
      data: {
        code,
        name: input.name.trim(),
        maxMembers: input.maxMembers ?? null,
        priceCrcFounder: Math.max(0, Math.round(input.priceCrcFounder ?? 0)),
        priceMxnFounder: Math.max(0, Math.round(input.priceMxnFounder ?? 0)),
        priceCrcNormal: Math.max(0, Math.round(input.priceCrcNormal ?? 0)),
        priceMxnNormal: Math.max(0, Math.round(input.priceMxnNormal ?? 0)),
        sort: (max._max.sort ?? 0) + 1,
      },
    });
  }

  async updatePlan(id: string, input: PlanInput) {
    if (!(await this.prisma.gymPlatformPlan.findUnique({ where: { id } }))) throw new NotFoundException('Plan no encontrado');
    return this.prisma.gymPlatformPlan.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name.trim() }),
        ...(input.maxMembers !== undefined && { maxMembers: input.maxMembers }),
        ...(input.priceCrcFounder !== undefined && { priceCrcFounder: Math.max(0, Math.round(input.priceCrcFounder)) }),
        ...(input.priceMxnFounder !== undefined && { priceMxnFounder: Math.max(0, Math.round(input.priceMxnFounder)) }),
        ...(input.priceCrcNormal !== undefined && { priceCrcNormal: Math.max(0, Math.round(input.priceCrcNormal)) }),
        ...(input.priceMxnNormal !== undefined && { priceMxnNormal: Math.max(0, Math.round(input.priceMxnNormal)) }),
        ...(input.active !== undefined && { active: input.active }),
      },
    });
  }

  async deletePlan(id: string) {
    const plan = await this.prisma.gymPlatformPlan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan no encontrado');
    const inUse = await this.prisma.gymBranch.count({ where: { plan: plan.code } });
    if (inUse > 0) throw new ConflictException(`${inUse} sede(s) usan este plan. Desactívalo en vez de borrarlo.`);
    await this.prisma.gymPlatformPlan.delete({ where: { id } });
    return { ok: true };
  }

  /** Recallyah le asigna un plan del catálogo a una sede. */
  async setBranchPlan(gymId: string, branchId: string, code: string, actorEmail: string) {
    const [branch, plan] = await Promise.all([
      this.prisma.gymBranch.findFirst({ where: { id: branchId, gymId }, select: { id: true, name: true } }),
      this.prisma.gymPlatformPlan.findUnique({ where: { code } }),
    ]);
    if (!branch) throw new NotFoundException('Sede no encontrada');
    if (!plan) throw new BadRequestException('Ese plan no existe');
    await this.prisma.gymBranch.update({ where: { id: branchId }, data: { plan: code } });
    void this.audit.log(gymId, actorEmail, 'admin', 'branch.plan', { branchName: branch.name, plan: plan.name });
    this.settings.invalidatePlatformCache();
    return { ok: true };
  }

  /** Registra un cobro: suma meses a "pagado hasta" y guarda el monto recibido. */
  async registerPayment(gymId: string, by: string, input: { months?: number; amount?: number; note?: string }, today: (tz: string) => string) {
    const gym = await this.prisma.gym.findUnique({
      where: { id: gymId },
      select: { currency: true, timezone: true, paidUntil: true, isFounder: true, branches: { where: { active: true }, select: { plan: true } } },
    });
    if (!gym) throw new NotFoundException('Gimnasio no encontrado');
    const months = Math.min(Math.max(Math.round(input.months ?? 1), 1), 24);
    const plans = await this.prisma.gymPlatformPlan.findMany();
    const byCode = new Map(plans.map((p) => [p.code, p]));
    const expected = gym.branches.reduce((n, b) => n + this.priceOf(byCode.get(b.plan), gym.currency, gym.isFounder), 0) * months;
    const amount = Math.max(0, Math.round(input.amount ?? expected));
    const day = today(gym.timezone);
    const prev = gym.paidUntil ? dayKey(gym.paidUntil) : null;
    const from = prev && prev > day ? prev : day;
    const newPaidUntil = new Date(`${addMonths(from, months)}T12:00:00.000Z`);
    await this.prisma.$transaction([
      this.prisma.gymPlatformPayment.create({
        data: { gymId, amount, currency: gym.currency, months, note: input.note?.trim() || null, prevPaidUntil: gym.paidUntil, newPaidUntil, createdByEmail: by },
      }),
      this.prisma.gym.update({ where: { id: gymId }, data: { paidUntil: newPaidUntil } }),
    ]);
    this.settings.invalidatePlatformCache();
    return { ok: true, amount, paidUntil: dayKey(newPaidUntil) };
  }
}
