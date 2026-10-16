import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { localNow } from '../../core/domain/tz';
import { weekStartOf } from '../../core/domain/day-schedule';
import { ChestsService } from '../chests/chests.service';
import { DesafiosService } from './desafios.service';

// Desafíos en DÚO (Oscar, 16 oct): uno invita a un amigo; cuando acepta, los dos
// comparten UN desafío de la semana y lo cumplen ENTRE LOS DOS (se suma lo de
// cada uno). Cumplido, cada uno reclama un cofre morado. Uno por persona por
// semana; vence el domingo sin castigo.

interface DuoDef {
  id: string;
  /** Medida semanal individual que se suma entre los dos (ver DesafiosService.measure). */
  base: string;
  meta: number;
}

export const DUOS: DuoDef[] = [
  { id: 'DU1', base: 'S3', meta: 40 }, // 40 hábitos entre los dos
  { id: 'DU2', base: 'S2', meta: 25 }, // 25 rutinas entre los dos
  { id: 'DU3', base: 'S1', meta: 1500 }, // 1500 XP entre los dos
  { id: 'DU4', base: 'S7', meta: 6 }, // 6 días perfectos entre los dos
  { id: 'DU5', base: 'S5', meta: 12 }, // 12 días con hábitos entre los dos
];

const defOf = (duoId: string) =>
  DUOS[createHash('sha1').update(duoId).digest().readUInt32BE(0) % DUOS.length];

@Injectable()
export class DuoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chests: ChestsService,
    private readonly desafios: DesafiosService,
  ) {}

  private async semanaDe(userId: string): Promise<string> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
    return weekStartOf(localNow(u?.timezone ?? 'UTC').day);
  }

  /** Dúo de esta semana (pendiente o activo) + invitaciones recibidas. */
  async get(userId: string) {
    const semana = await this.semanaDe(userId);
    const duo = await this.prisma.desafioDuo.findFirst({
      where: { semana, status: { in: ['pending', 'active'] }, OR: [{ fromUserId: userId }, { toUserId: userId }] },
      orderBy: { createdAt: 'desc' },
    });
    const recibidas = await this.prisma.desafioDuo.findMany({
      where: { toUserId: userId, semana, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
    const ids = [...new Set([...(duo ? [duo.fromUserId, duo.toUserId] : []), ...recibidas.map((r) => r.fromUserId)])];
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, avatar: true } });
    const who = (id: string) => users.find((u) => u.id === id) ?? { id, name: null, avatar: null };

    let actual: unknown = null;
    if (duo) {
      const compaId = duo.fromUserId === userId ? duo.toUserId : duo.fromUserId;
      const def = defOf(duo.id);
      let desafio: unknown = null;
      if (duo.status === 'active') {
        const [mio, suyo, reclamado] = await Promise.all([
          this.desafios.weekly(userId, def.base),
          this.desafios.weekly(compaId, def.base),
          this.prisma.chest.count({ where: { userId, source: 'duo', sourceKey: `duo:${duo.id}:${userId}` } }),
        ]);
        const progreso = Math.min(def.meta, mio + suyo);
        desafio = { id: def.id, meta: def.meta, mio, suyo, progreso, completo: progreso >= def.meta, reclamado: reclamado > 0 };
      }
      actual = { id: duo.id, status: duo.status, yoInvite: duo.fromUserId === userId, compa: who(compaId), desafio };
    }
    return {
      duo: actual,
      invitaciones: duo?.status === 'active' ? [] : recibidas.map((r) => ({ id: r.id, from: who(r.fromUserId) })),
    };
  }

  async invite(userId: string, friendId: string) {
    if (friendId === userId) throw new BadRequestException({ code: 'self', message: 'No puede invitarse a sí mismo.' });
    const amigos = await this.prisma.friendship.count({ where: { userId, friendId } });
    if (!amigos) throw new BadRequestException({ code: 'not-friend', message: 'Solo puede invitar a sus amigos.' });
    const semana = await this.semanaDe(userId);
    const ocupado = await this.prisma.desafioDuo.count({
      where: { semana, status: { in: ['pending', 'active'] }, OR: [{ fromUserId: userId }, { toUserId: userId, status: 'active' }] },
    });
    if (ocupado) throw new ConflictException({ code: 'busy', message: 'Ya tiene un dúo esta semana.' });
    const suyo = await this.prisma.desafioDuo.count({
      where: { semana, status: 'active', OR: [{ fromUserId: friendId }, { toUserId: friendId }] },
    });
    if (suyo) throw new ConflictException({ code: 'friend-busy', message: 'Su amigo ya tiene un dúo esta semana.' });
    await this.prisma.desafioDuo.create({ data: { fromUserId: userId, toUserId: friendId, semana } });
    return this.get(userId);
  }

  async answer(userId: string, id: string, accept: boolean) {
    const duo = await this.prisma.desafioDuo.findUnique({ where: { id } });
    if (!duo || duo.toUserId !== userId || duo.status !== 'pending') throw new NotFoundException({ code: 'not-found', message: 'Esa invitación ya no está.' });
    if (accept) {
      const ocupado = await this.prisma.desafioDuo.count({
        where: {
          semana: duo.semana,
          status: 'active',
          OR: [{ fromUserId: { in: [userId, duo.fromUserId] } }, { toUserId: { in: [userId, duo.fromUserId] } }],
        },
      });
      if (ocupado) throw new ConflictException({ code: 'busy', message: 'Alguno de los dos ya tiene un dúo esta semana.' });
      await this.prisma.$transaction([
        this.prisma.desafioDuo.update({ where: { id }, data: { status: 'active' } }),
        // Las demás invitaciones pendientes de los dos quedan sin efecto.
        this.prisma.desafioDuo.updateMany({
          where: {
            id: { not: id },
            semana: duo.semana,
            status: 'pending',
            OR: [{ fromUserId: { in: [userId, duo.fromUserId] } }, { toUserId: { in: [userId, duo.fromUserId] } }],
          },
          data: { status: 'canceled' },
        }),
      ]);
    } else {
      await this.prisma.desafioDuo.update({ where: { id }, data: { status: 'rejected' } });
    }
    return this.get(userId);
  }

  /** Cancelar la invitación que mandó (todavía pendiente). */
  async cancel(userId: string, id: string) {
    await this.prisma.desafioDuo.updateMany({ where: { id, fromUserId: userId, status: 'pending' }, data: { status: 'canceled' } });
    return this.get(userId);
  }

  async claim(userId: string, id: string) {
    const { duo } = (await this.get(userId)) as { duo: { id: string; desafio: { completo: boolean } | null } | null };
    if (!duo || duo.id !== id || !duo.desafio) throw new BadRequestException({ code: 'not-active', message: 'Ese dúo no está activo.' });
    if (!duo.desafio.completo) throw new ConflictException({ code: 'not-done', message: 'Todavía no está cumplido.' });
    const chest = await this.chests.grant(userId, 'morado', 'duo', `duo:${id}:${userId}`);
    if (!chest) throw new ConflictException({ code: 'already', message: 'Ya lo reclamó.' });
    return { chest: { ...chest, source: 'duo' } };
  }
}
