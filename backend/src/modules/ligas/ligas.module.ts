import { Module } from '@nestjs/common';
import { LigasController } from './infrastructure/http/ligas.controller';
import { PrismaLeagueRepository } from './infrastructure/persistence/prisma-league.repository';
import { LEAGUE_REPOSITORY } from './domain/league.repository.port';
import {
  CreatePrivateLeagueUseCase,
  GetMyLeagueStatusUseCase,
  JoinPrivateLeagueUseCase,
  RemoveMemberFromPrivateLeagueUseCase,
  SyncRecoveredTimeUseCase,
} from './application/use-cases/liga.use-cases';

const repoProvider = { provide: LEAGUE_REPOSITORY, useClass: PrismaLeagueRepository };

@Module({
  controllers: [LigasController],
  providers: [
    repoProvider,
    GetMyLeagueStatusUseCase,
    SyncRecoveredTimeUseCase,
    CreatePrivateLeagueUseCase,
    JoinPrivateLeagueUseCase,
    RemoveMemberFromPrivateLeagueUseCase,
  ],
  exports: [repoProvider],
})
export class LigasModule {}
