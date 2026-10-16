import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { esInstanciaDeCron } from '../../core/domain/cluster';
import { RetosService } from './retos.service';

// Cada hora: arrancar retos que llegaron a su fecha, actualizar puntajes y cerrar
// los terminados (reparte el bote). Leer un reto también lo avanza.
@Injectable()
export class RetosScheduler {
  private readonly logger = new Logger(RetosScheduler.name);
  constructor(private readonly retos: RetosService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async tick(): Promise<void> {
    if (!esInstanciaDeCron()) return;
    try {
      await this.retos.progressAll();
    } catch (e) {
      this.logger.error(`Retos: ${String(e)}`);
    }
  }
}
