import { Module } from '@nestjs/common';
import { GeckosController } from './infrastructure/http/geckos.controller';
import { PrismaGeckosRepository } from './infrastructure/persistence/prisma-geckos.repository';
import { GECKOS_REPOSITORY } from './domain/geckos.repository.port';
import { BuyGeckoUseCase, GetGeckosUseCase } from './application/geckos.use-cases';
import { CoinsModule } from '../coins/coins.module';

const repoProvider = { provide: GECKOS_REPOSITORY, useClass: PrismaGeckosRepository };

@Module({
  // CoinsModule exporta el repo de monedas para LEER saldos en la vitrina. El
  // saldo baja dentro de la transacción de compra del repo de geckos, que es el
  // único lugar donde pasa.
  imports: [CoinsModule],
  controllers: [GeckosController],
  providers: [repoProvider, GetGeckosUseCase, BuyGeckoUseCase],
})
export class GeckosModule {}
