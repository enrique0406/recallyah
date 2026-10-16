import { Module } from '@nestjs/common';
import { ChestsController } from './chests.controller';
import { ChestsService } from './chests.service';

// Cofres (spec Parte 8). Exporta el servicio para que completados, desafíos,
// ligas y anuncios puedan otorgar cofres.
@Module({
  controllers: [ChestsController],
  providers: [ChestsService],
  exports: [ChestsService],
})
export class ChestsModule {}
