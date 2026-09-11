import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { esInstanciaDeCron } from '../../../../core/domain/cluster';
import { AdvanceBotProgressUseCase } from '../../application/use-cases/advance-bot-progress.use-case';
import { FillLeagueGroupsWithBotsUseCase } from '../../application/use-cases/fill-league-groups-with-bots.use-case';

// Cada hora: rellena grupos globales cortos y hace avanzar a los bots.
@Injectable()
export class LeagueBotsScheduler {
  private readonly logger = new Logger(LeagueBotsScheduler.name);

  constructor(
    private readonly fillBots: FillLeagueGroupsWithBotsUseCase,
    private readonly advanceBots: AdvanceBotProgressUseCase,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async hourly(): Promise<void> {
    if (!esInstanciaDeCron()) return;

    try {
      const fill = await this.fillBots.execute();
      const advance = await this.advanceBots.execute();
      this.logger.log(
        `Bots: +${fill.added} asiento(s) en ${fill.groups} grupo(s) cortos; ` +
          `${advance.updated} bot(s) avanzaron`,
      );
    } catch (e) {
      this.logger.error(`Job de bots falló: ${String(e)}`);
    }
  }
}
