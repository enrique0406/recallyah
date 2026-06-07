import { Injectable } from '@nestjs/common';
import type { PetState as PrismaPet } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { PetRepository } from '../../domain/pet.repository.port';
import { EMPTY_PET, type PetStateEntity } from '../../domain/pet.entity';
import type { GeckoType } from '../../../../core/domain/types';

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
}
