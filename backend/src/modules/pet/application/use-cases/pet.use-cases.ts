import { Inject, Injectable } from '@nestjs/common';
import { PET_REPOSITORY, type PetRepository } from '../../domain/pet.repository.port';
import { pickGeckoType, type PetStateEntity } from '../../domain/pet.entity';
import type { Gender } from '../../../../core/domain/types';

@Injectable()
export class GetPetUseCase {
  constructor(@Inject(PET_REPOSITORY) private readonly repo: PetRepository) {}
  execute(userId: string): Promise<PetStateEntity> {
    return this.repo.findByUser(userId);
  }
}

@Injectable()
export class HatchPetUseCase {
  constructor(@Inject(PET_REPOSITORY) private readonly repo: PetRepository) {}

  // Idempotente: si ya eclosionó, no cambia el tipo (latch).
  async execute(userId: string, gender?: Gender): Promise<PetStateEntity> {
    const current = await this.repo.findByUser(userId);
    if (current.eclosionado) return current;
    const tipo = pickGeckoType(gender);
    return this.repo.hatch(userId, tipo);
  }
}
