import { Module } from '@nestjs/common';
import { PetController } from './infrastructure/http/pet.controller';
import { PrismaPetRepository } from './infrastructure/persistence/prisma-pet.repository';
import { PET_REPOSITORY } from './domain/pet.repository.port';
import {
  GetPetUseCase,
  HatchPetUseCase,
} from './application/use-cases/pet.use-cases';

const repoProvider = { provide: PET_REPOSITORY, useClass: PrismaPetRepository };

@Module({
  controllers: [PetController],
  providers: [repoProvider, GetPetUseCase, HatchPetUseCase],
  exports: [repoProvider, GetPetUseCase],
})
export class PetModule {}
