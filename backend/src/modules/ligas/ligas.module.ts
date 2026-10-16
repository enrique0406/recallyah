import { Module } from '@nestjs/common';
import { LigasController } from './infrastructure/http/ligas.controller';
import { PrismaLeagueRepository } from './infrastructure/persistence/prisma-league.repository';
import { LEAGUE_REPOSITORY } from './domain/league.repository.port';
import { CloseLeagueSeasonUseCase } from './application/use-cases/close-league-season.use-case';
import { FillLeagueGroupsWithBotsUseCase } from './application/use-cases/fill-league-groups-with-bots.use-case';
import { AdvanceBotProgressUseCase } from './application/use-cases/advance-bot-progress.use-case';
import {
  CreatePrivateLeagueUseCase,
  GetMyLeagueStatusUseCase,
  JoinPrivateLeagueUseCase,
  SyncRecoveredTimeUseCase,
} from './application/use-cases/liga.use-cases';
import { LeagueBotsScheduler } from './infrastructure/scheduler/league-bots.scheduler';
import { LeagueSeasonScheduler } from './infrastructure/scheduler/league-season.scheduler';
import { ChestsModule } from '../chests/chests.module';
import { LeagueXpService } from './application/league-xp.service';

const repoProvider = { provide: LEAGUE_REPOSITORY, useClass: PrismaLeagueRepository };

@Module({
  // ChestsModule: el podio de la liga global premia con cofres (Oscar, 15 oct).
  imports: [ChestsModule],
  controllers: [LigasController],
  providers: [
    repoProvider,
    GetMyLeagueStatusUseCase,
    SyncRecoveredTimeUseCase,
    CreatePrivateLeagueUseCase,
    JoinPrivateLeagueUseCase,
    FillLeagueGroupsWithBotsUseCase,
    AdvanceBotProgressUseCase,
    CloseLeagueSeasonUseCase,
    LeagueSeasonScheduler,
    LeagueBotsScheduler,
    LeagueXpService,
  ],
  exports: [repoProvider, LeagueXpService],
})
export class LigasModule {}
