import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { PrismaCoinsRepository } from '../coins/infrastructure/persistence/prisma-coins.repository';
import { LeagueXpService } from '../ligas/application/league-xp.service';
import { addDays, dayKeyToDate, toDayKey } from '../../core/domain/dates';

// Retos entre amigos (spec 5.3 + decisiones de Oscar del 15 oct 2026):
//  · Tipos: XP ganados · hábitos y rutinas completados · racha más larga (sin
//    duración: gana el último que mantiene la racha) · quién llega primero a N XP.
//  · Cada jugador apuesta lo mismo (mínimo 20 geckoins o 10 gcoins, sin máximo).
//  · Gana UNO; si hay empate, el bote se reparte entre los empatados. La app no
//    cobra nada. Quien sale pierde lo apostado (queda en el bote).
//  · Se entra con el enlace/código o aceptando una invitación, solo antes de que
//    empiece. Si al empezar hay menos de 2 jugadores, se cancela y se devuelve.

export const RETO_TYPES = ['xp', 'completados', 'racha', 'primero'] as const;
export type RetoType = (typeof RETO_TYPES)[number];
export const MIN_BET = { geckcoin: 20, gcoin: 10 } as const;
export const MAX_PLAYERS = 20;

export interface CreateRetoInput {
  name: string;
  type: RetoType;
  meta?: number;
  currency: 'geckcoin' | 'gcoin';
  bet: number;
  maxPlayers: number;
  startDay: string; // YYYY-MM-DD (empieza a las 00:00 de ese día, UTC)
  durationDays?: number; // no aplica a "racha"
}

/** Cuánto espera un reto abierto a que entre el 2.º jugador antes de cancelarse. */
const ESPERA_MS = 3 * 24 * 3600_000;

@Injectable()
export class RetosService {
  private readonly logger = new Logger(RetosService.name);
  private readonly coins: PrismaCoinsRepository;

  constructor(
    private readonly prisma: PrismaService,
    private readonly xp: LeagueXpService,
  ) {
    this.coins = new PrismaCoinsRepository(prisma);
  }

  // ── Crear / entrar / invitar / salir ────────────────────────────────────

  async create(userId: string, input: CreateRetoInput) {
    const name = input.name.trim();
    if (!name) throw new BadRequestException({ code: 'name', message: 'Falta el nombre del reto.' });
    if (input.bet < MIN_BET[input.currency]) {
      throw new BadRequestException({ code: 'min-bet', message: `La apuesta mínima es ${MIN_BET[input.currency]}.` });
    }
    if (input.maxPlayers < 2 || input.maxPlayers > MAX_PLAYERS) throw new BadRequestException({ code: 'players', message: 'Jugadores entre 2 y 20.' });
    if (input.type === 'primero' && !(input.meta && input.meta > 0)) throw new BadRequestException({ code: 'meta', message: 'Falta la meta de XP.' });
    const startsAt = new Date(`${input.startDay}T00:00:00Z`);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() - 24 * 3600_000) {
      throw new BadRequestException({ code: 'start', message: 'La fecha de inicio no es válida.' });
    }
    const days = input.type === 'racha' ? null : Math.max(1, Math.min(90, Math.trunc(input.durationDays ?? 7)));
    const endsAt = days ? new Date(startsAt.getTime() + days * 24 * 3600_000) : null;

    const reto = await this.prisma.reto.create({
      data: {
        name: name.slice(0, 60),
        type: input.type,
        meta: input.type === 'primero' ? input.meta! : null,
        currency: input.currency,
        bet: Math.trunc(input.bet),
        maxPlayers: Math.trunc(input.maxPlayers),
        startsAt,
        endsAt,
        inviteCode: randomBytes(6).toString('base64url').slice(0, 8).toUpperCase(),
        createdById: userId,
      },
    });
    try {
      await this.pay(userId, reto.id, reto.currency, reto.bet);
    } catch (e) {
      await this.prisma.reto.delete({ where: { id: reto.id } });
      throw e;
    }
    return this.detail(userId, reto.id);
  }

  async joinByCode(userId: string, code: string) {
    const reto = await this.prisma.reto.findUnique({ where: { inviteCode: code.trim().toUpperCase() } });
    if (!reto) throw new NotFoundException({ code: 'unknown-code', message: 'Ese código no es válido.' });
    await this.join(userId, reto.id);
    return this.detail(userId, reto.id);
  }

  private async join(userId: string, retoId: string) {
    const reto = await this.prisma.reto.findUniqueOrThrow({ where: { id: retoId }, include: { players: true } });
    if (reto.players.some((p) => p.userId === userId)) return;
    if (reto.status !== 'open') {
      throw new ConflictException({ code: 'started', message: 'El reto ya empezó.' });
    }
    if (reto.players.length >= reto.maxPlayers) throw new ConflictException({ code: 'full', message: 'El reto está lleno.' });
    await this.pay(userId, retoId, reto.currency, reto.bet);
  }

  /** Cobra la apuesta y suma al jugador, todo o nada. */
  private async pay(userId: string, retoId: string, currency: string, bet: number) {
    const cur = currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin;
    try {
      await this.prisma.$transaction(async (tx) => {
        const off = await tx.coinBalance.updateMany({
          where: { userId, currency: cur, amount: { gte: bet } },
          data: { amount: { decrement: bet } },
        });
        if (off.count !== 1) throw new SinSaldo();
        await tx.coinLedger.create({
          data: {
            userId,
            currency: cur,
            delta: -bet,
            reason: 'reto_bet',
            idempotencyKey: `reto:${retoId}:bet`,
            meta: { retoId } as Prisma.InputJsonValue,
          },
        });
        await tx.retoPlayer.create({ data: { retoId, userId } });
      });
    } catch (e) {
      if (e instanceof SinSaldo) throw new ConflictException({ code: 'insufficient', message: 'No le alcanzan las monedas.' });
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return; // ya estaba
      throw e;
    }
  }

  async invite(userId: string, retoId: string, friendId: string) {
    const reto = await this.prisma.reto.findUnique({ where: { id: retoId }, include: { players: true } });
    if (!reto || !reto.players.some((p) => p.userId === userId && !p.leftAt)) throw new NotFoundException();
    if (reto.status !== 'open') throw new ConflictException({ code: 'started', message: 'El reto ya empezó.' });
    const amigos = await this.prisma.friendship.count({ where: { userId, friendId } });
    if (!amigos) throw new ForbiddenException({ code: 'not-friend', message: 'Solo puede invitar a sus amigos.' });
    if (reto.players.some((p) => p.userId === friendId)) return { ok: true };
    // Se puede volver a invitar a quien rechazó mientras no empiece.
    await this.prisma.retoInvite.upsert({
      where: { retoId_toUserId: { retoId, toUserId: friendId } },
      create: { retoId, fromUserId: userId, toUserId: friendId },
      update: { status: 'pending', fromUserId: userId },
    });
    return { ok: true };
  }

  async answerInvite(userId: string, inviteId: string, accept: boolean) {
    const inv = await this.prisma.retoInvite.findFirst({ where: { id: inviteId, toUserId: userId, status: 'pending' } });
    if (!inv) throw new NotFoundException();
    if (accept) await this.join(userId, inv.retoId);
    await this.prisma.retoInvite.update({ where: { id: inv.id }, data: { status: accept ? 'accepted' : 'rejected' } });
    return accept ? this.detail(userId, inv.retoId) : { ok: true };
  }

  /** Salir: pierde lo apostado (queda en el bote). */
  async leave(userId: string, retoId: string) {
    const n = await this.prisma.retoPlayer.updateMany({ where: { retoId, userId, leftAt: null }, data: { leftAt: new Date() } });
    if (!n.count) throw new NotFoundException();
    await this.progress(retoId);
    return { ok: true };
  }

  // ── Lectura ──────────────────────────────────────────────────────────────

  async list(userId: string) {
    const [mine, invites] = await Promise.all([
      this.prisma.retoPlayer.findMany({ where: { userId }, select: { retoId: true }, orderBy: { joinedAt: 'desc' } }),
      this.prisma.retoInvite.findMany({
        where: { toUserId: userId, status: 'pending', reto: { status: 'open' } },
        include: { reto: { select: { id: true, name: true, type: true, currency: true, bet: true, startsAt: true } } },
      }),
    ]);
    const froms = await this.prisma.user.findMany({
      where: { id: { in: invites.map((i) => i.fromUserId) } },
      select: { id: true, name: true, avatar: true },
    });
    const retos = [];
    for (const m of mine) retos.push(await this.detail(userId, m.retoId));
    return {
      retos,
      invitaciones: invites.map((i) => ({
        id: i.id,
        reto: i.reto,
        de: froms.find((f) => f.id === i.fromUserId) ?? null,
      })),
    };
  }

  async detail(userId: string, retoId: string) {
    await this.progress(retoId);
    const reto = await this.prisma.reto.findUnique({ where: { id: retoId }, include: { players: true } });
    if (!reto || !reto.players.some((p) => p.userId === userId)) throw new NotFoundException();
    const users = await this.prisma.user.findMany({
      where: { id: { in: reto.players.map((p) => p.userId) } },
      select: { id: true, name: true, avatar: true },
    });
    const players = reto.players
      .map((p) => {
        const u = users.find((x) => x.id === p.userId);
        return { userId: p.userId, name: u?.name ?? null, avatar: u?.avatar ?? null, score: p.score, out: p.out, left: !!p.leftAt };
      })
      .sort((a, b) => Number(a.left) - Number(b.left) || b.score - a.score);
    return {
      id: reto.id,
      name: reto.name,
      type: reto.type,
      meta: reto.meta,
      currency: reto.currency,
      bet: reto.bet,
      bote: reto.bet * reto.players.length,
      maxPlayers: reto.maxPlayers,
      startsAt: reto.startsAt.toISOString(),
      endsAt: reto.endsAt?.toISOString() ?? null,
      status: reto.status,
      inviteCode: reto.inviteCode,
      soyCreador: reto.createdById === userId,
      winners: (reto.winners as string[] | null) ?? [],
      players,
    };
  }

  // ── Avance: arranque, puntajes y cierre ──────────────────────────────────

  /** Lo llama el cron cada hora (y cada lectura). Idempotente. */
  async progressAll(): Promise<void> {
    const retos = await this.prisma.reto.findMany({ where: { status: { in: ['open', 'active'] } }, select: { id: true } });
    for (const r of retos) {
      try {
        await this.progress(r.id);
      } catch (e) {
        this.logger.error(`Reto ${r.id}: ${String(e)}`);
      }
    }
  }

  async progress(retoId: string): Promise<void> {
    const reto = await this.prisma.reto.findUnique({ where: { id: retoId }, include: { players: true } });
    if (!reto || reto.status === 'finished' || reto.status === 'canceled') return;
    const now = new Date();
    if (reto.status === 'open') {
      if (now < reto.startsAt) return;
      const activos = reto.players.filter((p) => !p.leftAt);
      if (activos.length < 2) {
        const vencido = now.getTime() >= reto.startsAt.getTime() + ESPERA_MS || (!!reto.endsAt && now >= reto.endsAt);
        if (vencido) await this.cancel(reto.id, activos.map((p) => p.userId), reto.currency, reto.bet);
        return;
      }
      // Si arranca tarde (esperó jugadores), el reto corre desde hoy y dura lo mismo.
      if (now.getTime() - reto.startsAt.getTime() > 24 * 3600_000) {
        const inicio = new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
        const fin = reto.endsAt ? new Date(inicio.getTime() + (reto.endsAt.getTime() - reto.startsAt.getTime())) : null;
        await this.prisma.reto.update({ where: { id: reto.id }, data: { status: 'active', startsAt: inicio, endsAt: fin } });
        reto.startsAt = inicio;
        reto.endsAt = fin;
      } else {
        await this.prisma.reto.update({ where: { id: reto.id }, data: { status: 'active' } });
      }
    }

    // Puntajes al día.
    const until = reto.endsAt && reto.endsAt < now ? reto.endsAt : now;
    for (const p of reto.players) {
      if (p.leftAt) continue;
      const { score, out } = await this.score(reto.type, p.userId, reto.startsAt, until);
      if (score !== p.score || out !== p.out) await this.prisma.retoPlayer.update({ where: { id: p.id }, data: { score, out } });
      p.score = score;
      p.out = out;
    }

    const vivos = reto.players.filter((p) => !p.leftAt);
    let terminado = false;
    if (reto.type === 'racha') terminado = vivos.filter((p) => !p.out).length <= 1;
    else if (reto.type === 'primero') terminado = vivos.some((p) => p.score >= (reto.meta ?? 0)) || (!!reto.endsAt && now >= reto.endsAt);
    else terminado = !!reto.endsAt && now >= reto.endsAt;
    if (vivos.length <= 1) terminado = true;
    if (!terminado) return;

    // Ganador(es): racha → el que sigue en pie (si cayeron todos juntos, la más larga).
    const candidatos = reto.type === 'racha' && vivos.some((p) => !p.out) ? vivos.filter((p) => !p.out) : vivos;
    const top = Math.max(0, ...candidatos.map((p) => p.score));
    const winners = candidatos.filter((p) => p.score === top).map((p) => p.userId);
    await this.payout(reto.id, reto.currency, reto.bet * reto.players.length, winners);
  }

  private async score(type: string, userId: string, from: Date, until: Date): Promise<{ score: number; out: boolean }> {
    if (type === 'xp' || type === 'primero') return { score: await this.xp.xpBetween(userId, from, until), out: false };
    if (type === 'completados') {
      const fromDay = from.toISOString().slice(0, 10);
      const toDay = new Date(until.getTime() - 1).toISOString().slice(0, 10);
      const n = await this.prisma.completion.count({
        where: { userId, day: { gte: fromDay, lte: toDay }, count: { gt: 0 }, item: { date: null } },
      });
      return { score: n, out: false };
    }
    // racha: días seguidos desde el inicio (abrir la app o día salvado). Si falta
    // un día ya cerrado (antes de hoy), quedó afuera.
    const [open, saved] = await Promise.all([
      this.prisma.appDay.findMany({ where: { userId, day: { gte: from.toISOString().slice(0, 10) } }, select: { day: true } }),
      this.prisma.streakSave.findMany({ where: { userId, day: { gte: from.toISOString().slice(0, 10) } }, select: { day: true } }),
    ]);
    const days = new Set([...open.map((d) => d.day), ...saved.map((d) => d.day)]);
    const today = toDayKey(until);
    let n = 0;
    for (let d = dayKeyToDate(from.toISOString().slice(0, 10)); toDayKey(d) <= today; d = addDays(d, 1)) {
      const k = toDayKey(d);
      if (days.has(k)) n++;
      else if (k < today) return { score: n, out: true };
    }
    return { score: n, out: false };
  }

  /** Reparte el bote entre los ganadores (empate → partes iguales). Sin comisión. */
  private async payout(retoId: string, currency: string, bote: number, winners: string[]) {
    const upd = await this.prisma.reto.updateMany({
      where: { id: retoId, status: { in: ['open', 'active'] } },
      data: { status: 'finished', winners: winners as Prisma.InputJsonValue, finishedAt: new Date() },
    });
    if (!upd.count || winners.length === 0) return;
    const parte = Math.floor(bote / winners.length);
    const resto = bote - parte * winners.length;
    for (let i = 0; i < winners.length; i++) {
      const delta = parte + (i === 0 ? resto : 0);
      if (delta <= 0) continue;
      await this.coins.credit({
        userId: winners[i],
        currency: currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin,
        delta,
        reason: 'reto_win',
        idempotencyKey: `reto:${retoId}:win`,
        meta: { retoId, winners },
      });
    }
  }

  /** Menos de 2 jugadores al empezar: se cancela y se devuelve todo. */
  /**
   * Eliminar el reto (solo quien lo creó, Oscar 16 oct). Si todavía estaba en
   * juego (abierto o activo), antes se devuelve lo apostado a cada jugador que
   * seguía adentro; después se borra con sus jugadores e invitaciones.
   */
  async remove(userId: string, retoId: string) {
    const reto = await this.prisma.reto.findUnique({ where: { id: retoId }, include: { players: true } });
    if (!reto) throw new NotFoundException({ code: 'not-found', message: 'Ese reto ya no existe.' });
    if (reto.createdById !== userId) throw new ForbiddenException({ code: 'not-owner', message: 'Solo quien creó el reto puede eliminarlo.' });
    const enJuego = await this.prisma.reto.updateMany({
      where: { id: retoId, status: { in: ['open', 'active'] } },
      data: { status: 'canceled', finishedAt: new Date() },
    });
    if (enJuego.count) {
      for (const p of reto.players.filter((x) => !x.leftAt)) {
        await this.coins.credit({
          userId: p.userId,
          currency: reto.currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin,
          delta: reto.bet,
          reason: 'reto_refund',
          idempotencyKey: `reto:${retoId}:refund`,
          meta: { retoId },
        });
      }
    }
    await this.prisma.reto.delete({ where: { id: retoId } });
    return { ok: true };
  }

  private async cancel(retoId: string, userIds: string[], currency: string, bet: number) {
    const upd = await this.prisma.reto.updateMany({ where: { id: retoId, status: 'open' }, data: { status: 'canceled', finishedAt: new Date() } });
    if (!upd.count) return;
    for (const userId of userIds) {
      await this.coins.credit({
        userId,
        currency: currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin,
        delta: bet,
        reason: 'reto_refund',
        idempotencyKey: `reto:${retoId}:refund`,
        meta: { retoId },
      });
    }
  }
}

class SinSaldo extends Error {}
