import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { localNow } from '../../core/domain/tz';
import { addDays, dayKeyToDate, toDayKey } from '../../core/domain/dates';
import { GECKO_SKU_PREFIX, GECKO_TYPES } from '../../core/domain/geckos-catalog';
import { geckoPhase, unlockedGeckoCount, withinGeckoPoints } from '../../core/domain/pet-points';

// Amigos (spec Parte 6.3 + decisiones de Oscar): se agregan SOLO por enlace
// (recallyah.com/amigo/<código>), como Duolingo. La amistad es simétrica. El
// perfil muestra: personaje (foto), nombre, día en que se unió, racha, XP, liga,
// personajes obtenidos con su fase, y la comparación yo vs. él.

export const AVATARS = ['memo', 'chispa', 'coral', 'roxi'] as const;
export type Avatar = (typeof AVATARS)[number];

@Injectable()
export class FriendsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Código del enlace propio (se crea la primera vez). */
  async myCode(userId: string): Promise<string> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { friendCode: true } });
    if (u?.friendCode) return u.friendCode;
    for (let i = 0; i < 5; i++) {
      const code = randomBytes(9).toString('base64url'); // 12 caracteres
      try {
        await this.prisma.user.update({ where: { id: userId }, data: { friendCode: code } });
        return code;
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      }
    }
    throw new Error('No se pudo generar el código');
  }

  async list(userId: string) {
    const [rows, code, me] = await Promise.all([
      this.prisma.friendship.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { friend: { select: { id: true, name: true, avatar: true } } },
      }),
      this.myCode(userId),
      this.prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } }),
    ]);
    return { code, avatar: me?.avatar ?? null, amigos: rows.map((r) => r.friend) };
  }

  /** Abrió el enlace de otra persona: quedan amigos los dos. Idempotente. */
  async accept(userId: string, code: string) {
    const other = await this.prisma.user.findUnique({ where: { friendCode: code }, select: { id: true, name: true, avatar: true } });
    if (!other) throw new NotFoundException({ code: 'unknown-code', message: 'Ese enlace no es válido.' });
    if (other.id === userId) throw new BadRequestException({ code: 'self', message: 'Ese es su propio enlace.' });
    await this.prisma.friendship.createMany({
      data: [
        { userId, friendId: other.id },
        { userId: other.id, friendId: userId },
      ],
      skipDuplicates: true,
    });
    return other;
  }

  async remove(userId: string, friendId: string): Promise<void> {
    await this.prisma.friendship.deleteMany({
      where: { OR: [{ userId, friendId }, { userId: friendId, friendId: userId }] },
    });
  }

  async setAvatar(userId: string, avatar: Avatar) {
    await this.prisma.user.update({ where: { id: userId }, data: { avatar } });
    return { avatar };
  }

  private async streak(userId: string, today: string): Promise<number> {
    const [open, saved] = await Promise.all([
      this.prisma.appDay.findMany({ where: { userId }, select: { day: true } }),
      this.prisma.streakSave.findMany({ where: { userId }, select: { day: true } }),
    ]);
    const days = new Set([...open.map((d) => d.day), ...saved.map((d) => d.day)]);
    let cur = dayKeyToDate(today);
    if (!days.has(today)) cur = addDays(cur, -1);
    let n = 0;
    while (days.has(toDayKey(cur)) && n < 3650) {
      n++;
      cur = addDays(cur, -1);
    }
    return n;
  }

  /** Personajes obtenidos (por progreso o comprados) con su fase. */
  private async geckos(userId: string) {
    const [pet, bought] = await Promise.all([
      this.prisma.petState.findUnique({ where: { userId }, select: { tipo: true, puntos: true, eclosionado: true } }),
      this.prisma.userItem.findMany({ where: { userId, sku: { startsWith: GECKO_SKU_PREFIX } }, select: { sku: true } }),
    ]);
    if (!pet?.eclosionado || !pet.tipo) return [];
    const order = [pet.tipo, ...GECKO_TYPES.filter((g) => g !== pet.tipo)];
    const unlocked = unlockedGeckoCount(pet.puntos);
    const out: { tipo: string; fase: number }[] = order.slice(0, unlocked).map((tipo, i) => ({
      tipo,
      fase: i < unlocked - 1 ? 3 : geckoPhase(withinGeckoPoints(pet.puntos)),
    }));
    for (const b of bought) {
      const tipo = b.sku.slice(GECKO_SKU_PREFIX.length);
      if (!out.some((g) => g.tipo === tipo)) out.push({ tipo, fase: 1 });
    }
    return out;
  }

  private async liga(userId: string): Promise<string | null> {
    const p = await this.prisma.leagueParticipant.findFirst({
      where: { userId, group: { type: 'global', season: { status: 'active' } } },
      select: { group: { select: { season: { select: { league: { select: { name: true } } } } } } },
    });
    return p?.group.season?.league.name ?? null;
  }

  /** Completados (count > 0) por tipo: totales y hábitos de hoy. */
  private async totals(userId: string, today: string) {
    const rows = await this.prisma.completion.findMany({
      where: { userId, count: { gt: 0 } },
      select: { day: true, item: { select: { isHabit: true, date: true } } },
    });
    const t = { habitos: 0, rutinas: 0, eventos: 0, habitosHoy: 0 };
    for (const r of rows) {
      if (!r.item) continue;
      if (r.item.date) t.eventos++;
      else if (r.item.isHabit) {
        t.habitos++;
        if (r.day === today) t.habitosHoy++;
      } else t.rutinas++;
    }
    return t;
  }

  /** ¿Comparten un grupo de liga (global o privado)? Ahí se ven los perfiles (spec 5.1). */
  private async sharesLeague(a: string, b: string): Promise<boolean> {
    const n = await this.prisma.leagueParticipant.count({
      where: { userId: a, group: { members: { some: { userId: b } } } },
    });
    return n > 0;
  }

  /** Agregar como amigo desde la liga (como Duolingo): solo a quien comparte liga. */
  async add(userId: string, otherId: string) {
    if (userId === otherId) throw new BadRequestException({ code: 'self', message: 'No puede agregarse a sí mismo.' });
    if (!(await this.sharesLeague(userId, otherId))) throw new NotFoundException({ code: 'not-found', message: 'Esa persona no está en su liga.' });
    await this.prisma.friendship.createMany({
      data: [
        { userId, friendId: otherId },
        { userId: otherId, friendId: userId },
      ],
      skipDuplicates: true,
    });
    return { ok: true };
  }

  /** Su propio resumen (Ajustes): foto, racha, XP, liga y personajes. */
  async me(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, avatar: true, createdAt: true, timezone: true } });
    if (!u) throw new NotFoundException();
    const hoy = localNow(u.timezone ?? 'UTC').day;
    const [racha, geckos, liga, pet, amigos] = await Promise.all([
      this.streak(userId, hoy),
      this.geckos(userId),
      this.liga(userId),
      this.prisma.petState.findUnique({ where: { userId }, select: { puntos: true } }),
      this.prisma.friendship.count({ where: { userId } }),
    ]);
    return { id: u.id, name: u.name, avatar: u.avatar, unido: u.createdAt.toISOString().slice(0, 10), racha, xp: pet?.puntos ?? 0, liga, geckos, amigos };
  }

  async profile(userId: string, friendId: string) {
    const ok = await this.prisma.friendship.findUnique({ where: { userId_friendId: { userId, friendId } }, select: { id: true } });
    if (!ok && !(await this.sharesLeague(userId, friendId))) {
      throw new NotFoundException({ code: 'not-friend', message: 'No es su amigo.' });
    }
    const [f, me] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: friendId },
        select: { id: true, name: true, avatar: true, createdAt: true, timezone: true },
      }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    ]);
    if (!f) throw new NotFoundException();
    const hoyEl = localNow(f.timezone ?? 'UTC').day;
    const hoyYo = localNow(me?.timezone ?? 'UTC').day;
    const [racha, geckos, liga, suyos, mios, pet] = await Promise.all([
      this.streak(friendId, hoyEl),
      this.geckos(friendId),
      this.liga(friendId),
      this.totals(friendId, hoyEl),
      this.totals(userId, hoyYo),
      this.prisma.petState.findUnique({ where: { userId: friendId }, select: { puntos: true } }),
    ]);
    return {
      id: f.id,
      name: f.name,
      avatar: f.avatar,
      unido: f.createdAt.toISOString().slice(0, 10),
      racha,
      xp: pet?.puntos ?? 0,
      liga,
      esAmigo: !!ok,
      geckos,
      comparacion: { yo: mios, el: suyos },
    };
  }
}
