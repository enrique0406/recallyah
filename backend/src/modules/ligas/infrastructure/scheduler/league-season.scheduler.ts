import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { esInstanciaDeCron } from '../../../../core/domain/cluster';
import { CloseLeagueSeasonUseCase } from '../../application/use-cases/close-league-season.use-case';

// Lunes 00:00 (zona del proceso). Cierra temporadas globales vencidas y reseat.
@Injectable()
export class LeagueSeasonScheduler {
  private readonly logger = new Logger(LeagueSeasonScheduler.name);

  constructor(private readonly closeSeason: CloseLeagueSeasonUseCase) {}

  @Cron('0 0 * * 1')
  async closeExpiredSeasons(): Promise<void> {
    if (!esInstanciaDeCron()) return;

    try {
      const reports = await this.closeSeason.closeDue(new Date());
      // Los que llegaron a mitad de semana (y el primer lunes de todos) entran ahora.
      const nuevos = await this.closeSeason.seatNewcomers();
      if (nuevos > 0) this.logger.log(`Ligas: ${nuevos} personas nuevas entraron a Bronce`);
      if (reports.length === 0) {
        this.logger.log('Cierre de ligas: ninguna temporada vencida');
        return;
      }
      for (const r of reports) {
        if (r.noop) {
          this.logger.log(`Cierre de ligas: ${r.leagueName || r.seasonId} ya estaba closed`);
          continue;
        }
        this.logger.log(
          `Cierre de ligas ${r.leagueName}: ${r.promoted} promoted, ${r.demoted} demoted, ${r.stayed} stayed`,
        );
      }
    } catch (e) {
      this.logger.error(`Cierre de ligas falló: ${String(e)}`);
    }
  }
}
