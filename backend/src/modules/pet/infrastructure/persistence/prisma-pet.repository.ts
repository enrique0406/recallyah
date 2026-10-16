import { Injectable } from '@nestjs/common';
import type { PetState as PrismaPet } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { PetRepository } from '../../domain/pet.repository.port';
import { EMPTY_PET, type PetStateEntity } from '../../domain/pet.entity';
import type { GeckoType } from '../../../../core/domain/types';
import {
  geckoPhase,
  totalPoints,
  XP_START_DAY,
  xpForKind,
  maxRewardDay,
  withinGeckoPoints,
} from '../../../../core/domain/pet-points';

function toDomain(row: PrismaPet): PetStateEntity {
  return {
    eclosionado: row.eclosionado,
    tipo: row.tipo,
    fase: row.fase,
    nacidoEl: row.nacidoEl,
    puntos: row.puntos,
  };
}

@Injectable()
export class PrismaPetRepository implements PetRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUser(userId: string): Promise<PetStateEntity> {
    const row = await this.prisma.petState.findUnique({ where: { userId } });
    return row ? toDomain(row) : { ...EMPTY_PET };
  }

  async hatch(userId: string, tipo: GeckoType): Promise<PetStateEntity> {
    const row = await this.prisma.petState.upsert({
      where: { userId },
      create: { userId, eclosionado: true, tipo, fase: 1, nacidoEl: new Date() },
      update: { eclosionado: true, tipo, fase: 1, nacidoEl: new Date() },
    });
    return toDomain(row);
  }

  // Recálculo COMPLETO, no incremental. El delta (`puntos += nuevo - viejo`) sería más
  // barato, pero driftea: borrar un item cascadea sus completions (schema: onDelete
  // Cascade) y el contador quedaría alto para siempre, sin forma de detectarlo. Esto
  // es una sola query agrupada sobre el índice (userId, day) que ya existe, y es
  // auto-reparable: cualquier inconsistencia se corrige en la siguiente marca.
  async recalcPoints(userId: string): Promise<PetStateEntity> {
    // Antes de XP_START_DAY: los puntos de siempre (tramos por día). Desde ahí: XP
    // por tipo (5 hábito · 10 rutina), solo si el item quedó completo ese día.
    const porDia = await this.prisma.completion.groupBy({
      by: ['day'],
      where: { userId, day: { lt: XP_START_DAY } },
      _count: { _all: true },
    });
    const nuevos = await this.prisma.completion.findMany({
      where: { userId, day: { gte: XP_START_DAY, lte: maxRewardDay() }, count: { gt: 0 } },
      select: { count: true, item: { select: { isHabit: true, date: true, targetType: true, targetCount: true } } },
    });
    const xp = nuevos.reduce((acc, c) => {
      const it = c.item;
      if (!it) return acc;
      const veces = it.targetType === 'daily' && it.targetCount && it.targetCount > 1 ? it.targetCount : 1;
      if (c.count < veces) return acc;
      return acc + xpForKind(it.date ? 'event' : it.isHabit ? 'habit' : 'routine');
    }, 0);

    // + XP de premio (cofres, etc.).
    const bonus = await this.prisma.xpBonus.aggregate({ where: { userId }, _sum: { delta: true } });
    const puntos = totalPoints(porDia.map((d) => d._count._all)) + xp + (bonus._sum.delta ?? 0);

    // `fase` 0 significa HUEVO en el dominio (ver EMPTY_PET). Se puede completar
    // eventos antes de que el gecko nazca —la eclosión pide 3 días de uso—, y esos
    // puntos se acumulan, pero la fase sigue siendo 0 hasta que nace: escribir 1 acá
    // haría pasar por nacido a un huevo. Una vez nacido, es la fase del gecko ACTUAL
    // (1..3): al completar uno, el contador arranca de nuevo con el siguiente.
    const actual = await this.prisma.petState.findUnique({
      where: { userId },
      select: { eclosionado: true },
    });
    const fase = actual?.eclosionado ? geckoPhase(withinGeckoPoints(puntos)) : 0;

    // Upsert y no update: si nunca eclosionó, la fila todavía no existe.
    const row = await this.prisma.petState.upsert({
      where: { userId },
      create: { userId, puntos, fase },
      update: { puntos, fase },
    });
    return toDomain(row);
  }
}
