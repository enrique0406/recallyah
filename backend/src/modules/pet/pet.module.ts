import { Module } from '@nestjs/common';
import { PetController } from './infrastructure/http/pet.controller';
import { PrismaPetRepository } from './infrastructure/persistence/prisma-pet.repository';
import { PET_REPOSITORY } from './domain/pet.repository.port';
import {
  GetPetUseCase,
  HatchPetUseCase,
  RecalcPetPointsUseCase,
} from './application/use-cases/pet.use-cases';
import { AppDaysModule } from '../app-days/app-days.module';

const repoProvider = { provide: PET_REPOSITORY, useClass: PrismaPetRepository };

@Module({
  imports: [AppDaysModule], // HatchPetUseCase valida incubación con app_days
  controllers: [PetController],
  providers: [repoProvider, GetPetUseCase, HatchPetUseCase, RecalcPetPointsUseCase],
  // RecalcPetPointsUseCase se exporta para completions e items: son los módulos que
  // cambian el historial del que se derivan los puntos.
  exports: [repoProvider, GetPetUseCase, RecalcPetPointsUseCase],
})
export class PetModule {}
