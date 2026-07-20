import { Inject, Injectable } from '@nestjs/common';
import { PET_REPOSITORY, type PetRepository } from '../../domain/pet.repository.port';
import {
  INCUBATION_DAYS,
  pickGeckoType,
  type PetStateEntity,
} from '../../domain/pet.entity';
import { ListAppDaysUseCase } from '../../../app-days/application/use-cases/app-day.use-cases';
import type { Gender } from '../../../../core/domain/types';

@Injectable()
export class GetPetUseCase {
  constructor(@Inject(PET_REPOSITORY) private readonly repo: PetRepository) {}
  execute(userId: string): Promise<PetStateEntity> {
    return this.repo.findByUser(userId);
  }
}

// Recalcula y persiste los puntos del gecko. Lo llaman los casos de uso que cambian
// el historial de completions: marcar/desmarcar un evento y borrar un item (que se
// lleva sus completions por cascada).
//
// El servidor es la AUTORIDAD de los puntos. Los clientes también los calculan, pero
// solo para mover la barra al instante mientras llega el snapshot; el valor bueno es
// este. Antes esta columna estaba en 0 permanente y el motor de notificaciones la
// leía igual, así que los avisos de evolución salían mal.
@Injectable()
export class RecalcPetPointsUseCase {
  constructor(@Inject(PET_REPOSITORY) private readonly repo: PetRepository) {}
  execute(userId: string): Promise<PetStateEntity> {
    return this.repo.recalcPoints(userId);
  }
}

@Injectable()
export class HatchPetUseCase {
  constructor(
    @Inject(PET_REPOSITORY) private readonly repo: PetRepository,
    private readonly listAppDays: ListAppDaysUseCase,
  ) {}

  // Idempotente: si ya eclosionó, no cambia el tipo (latch).
  // Incubación validada EN EL SERVER: el huevo solo nace cuando el usuario tiene
  // al menos INCUBATION_DAYS días distintos de uso (app_days). Antes el cliente
  // decidía cuándo llamar a hatch; ahora el server es la autoridad y no se puede
  // forzar la eclosión temprana.
  async execute(userId: string, gender?: Gender): Promise<PetStateEntity> {
    const current = await this.repo.findByUser(userId);
    if (current.eclosionado) return current;

    const appDays = await this.listAppDays.execute(userId);
    if (appDays.length < INCUBATION_DAYS) return current; // aún incubando

    const tipo = pickGeckoType(gender);
    return this.repo.hatch(userId, tipo);
  }
}
