import { Module } from '@nestjs/common';
import { StreakController } from './streak.controller';
import { StreakService } from './streak.service';

// Protector de racha (spec Parte 11). Exporta el servicio para app-days (revisa
// al entrar) y para el snapshot (días salvados).
@Module({
  controllers: [StreakController],
  providers: [StreakService],
  exports: [StreakService],
})
export class StreakModule {}
