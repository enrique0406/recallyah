import { Module } from '@nestjs/common';
import { CoinsModule } from '../coins/coins.module';
import { DivisasController } from './infrastructure/http/divisas.controller';
import { PrismaDivisasRepository } from './infrastructure/persistence/prisma-divisas.repository';
import { RevenueCatGcoinVerifier } from './infrastructure/iap/revenuecat-gcoin.verifier';
import { DIVISAS_REPOSITORY } from './domain/divisas.repository.port';
import { GCOIN_IAP_VERIFIER } from './domain/gcoin-iap.verifier.port';
import {
  BuyGcoinUseCase,
  ConvertUseCase,
  GetDivisasUseCase,
} from './application/divisas.use-cases';

const repoProvider = { provide: DIVISAS_REPOSITORY, useClass: PrismaDivisasRepository };
const verifierProvider = { provide: GCOIN_IAP_VERIFIER, useClass: RevenueCatGcoinVerifier };

@Module({
  // CoinsModule exporta el repositorio de monedas: la vitrina lee saldos y el IAP
  // acredita gcoin por su `credit()`. El CAMBIO baja saldo dentro de su propia
  // transacción interactiva (PrismaDivisasRepository), único lugar donde eso pasa.
  imports: [CoinsModule],
  controllers: [DivisasController],
  providers: [repoProvider, verifierProvider, GetDivisasUseCase, ConvertUseCase, BuyGcoinUseCase],
})
export class DivisasModule {}
