import { Module } from '@nestjs/common';
import { StoreController } from './infrastructure/http/store.controller';
import { PrismaStoreRepository } from './infrastructure/persistence/prisma-store.repository';
import { STORE_REPOSITORY } from './domain/store.repository.port';
import { BuyItemUseCase, GetStoreUseCase } from './application/store.use-cases';
import { CoinsModule } from '../coins/coins.module';

const repoProvider = { provide: STORE_REPOSITORY, useClass: PrismaStoreRepository };

@Module({
  // CoinsModule exporta el repositorio de monedas: la tienda necesita LEER saldos
  // para la vitrina. Escribirlos es otra historia — eso pasa dentro de la
  // transacción de compra del repositorio de tienda, que es el único lugar donde
  // un saldo baja.
  imports: [CoinsModule],
  controllers: [StoreController],
  providers: [repoProvider, GetStoreUseCase, BuyItemUseCase],
  // Se exporta para que el módulo de tags pueda preguntar qué SKUs tiene el
  // usuario y así validar que el color que manda sea suyo.
  exports: [repoProvider],
})
export class StoreModule {}
