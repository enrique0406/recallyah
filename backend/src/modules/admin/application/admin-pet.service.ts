import { Injectable } from '@nestjs/common';
import type { GeckoType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AdminUserLookupService } from './admin-user-lookup.service';
import { EMPTY_PET, pickGeckoType } from '../../pet/domain/pet.entity';
import { PHASE_BOUNDS } from '../../../core/domain/pet-points';

export interface PetPhaseStatus {
  eclosionado: boolean;
  tipo: GeckoType | null;
  fase: number;
  puntos: number;
}

// Da fases del gecko A MANO para testing del backoffice (sin completar hábitos
// de verdad). ⚠️ `puntos` es la fuente que RecalcPetPointsUseCase recalcula
// DESDE CERO cada vez que el usuario marca/desmarca algo o borra un ítem (ver
// prisma-pet.repository.ts): en una cuenta con actividad real, el siguiente
// palomeo puede pisar este avance manual. Pensado para cuentas de prueba
// vacías, igual que grant-pro/grant-gecko.
@Injectable()
export class AdminPetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookup: AdminUserLookupService,
  ) {}

  // Acepta id o email, igual que /subscription, /profile y /geckos.
  async getPet(idOrEmail: string): Promise<PetPhaseStatus> {
    const user = await this.lookup.findByIdOrEmail(idOrEmail);
    return this.getPetByUserId(user.id);
  }

  private async getPetByUserId(userId: string): Promise<PetPhaseStatus> {
    const row = await this.prisma.petState.findUnique({ where: { userId } });
    return row
      ? { eclosionado: row.eclosionado, tipo: row.tipo, fase: row.fase, puntos: row.puntos }
      : { ...EMPTY_PET };
  }

  // `puntos` queda en el arranque de la fase pedida (0 / 900 / 1800) — mismo
  // criterio que PHASE_BOUNDS. Si la cuenta ya venía de fases o geckos
  // anteriores, esto la deja en la fase pedida DEL GECKO ELEGIDO, no acumula
  // lo previo: es coherente para una cuenta de prueba, no para reproducir el
  // historial real de alguien.
  //
  // `tipoElegido` cambia CUÁL personaje es el gecko activo (pet_states.tipo).
  // Si se omite, se conserva el que ya tenía (o se sortea uno recién nacido).
  async setPhase(
    userId: string,
    adminId: string,
    fase: 1 | 2 | 3,
    reason: string,
    tipoElegido?: GeckoType,
  ): Promise<PetPhaseStatus> {
    const actual = await this.prisma.petState.findUnique({ where: { userId } });
    const tipo = tipoElegido ?? actual?.tipo ?? pickGeckoType();
    const puntos = PHASE_BOUNDS[fase - 1];

    await this.prisma.$transaction([
      this.prisma.petState.upsert({
        where: { userId },
        create: { userId, eclosionado: true, tipo, fase, puntos, nacidoEl: new Date() },
        update: { eclosionado: true, tipo, fase, puntos, nacidoEl: actual?.nacidoEl ?? new Date() },
      }),
      this.prisma.auditLog.create({
        data: {
          adminId,
          action: 'pet.set-phase',
          targetUserId: userId,
          metadata: { tipo, fase, puntos, reason } as Prisma.InputJsonValue,
        },
      }),
    ]);

    return this.getPetByUserId(userId);
  }
}
