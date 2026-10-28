import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { esInstanciaDeCron } from '../../../../core/domain/cluster';
import { CloseLeagueSeasonUseCase } from '../../application/use-cases/close-league-season.use-case';

// Lunes 00:00 (zona del proceso). Cierra temporadas globales vencidas y reseat.
@Injectable()
export class LeagueSeasonScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(LeagueSeasonScheduler.name);

  constructor(private readonly closeSeason: CloseLeagueSeasonUseCase) {}

  // Red de seguridad: si el servidor estaba apagado el lunes a las 00:00 el cron
  // de abajo nunca corrió y nadie quedó en una liga ("0 XP", "Termina en 0 h").
  // Al arrancar, y cada hora, se cierra lo vencido y se abre la semana actual.
  async onApplicationBootstrap(): Promise<void> {
    await this.catchUp();
  }

  @Cron('5 * * * *')
  async catchUp(): Promise<void> {
    if (!esInstanciaDeCron()) return;
    try {
      const r = await this.closeSeason.catchUp(new Date());
      if (r.closed > 0 || r.seated > 0) {
        this.logger.log(`Ligas al día: ${r.closed} temporadas cerradas, ${r.seated} personas sentadas`);
      }
    } catch (e) {
      this.logger.error(`Ligas catch-up falló: ${String(e)}`);
    }
  }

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
