import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { BuyItemUseCase, GetStoreUseCase } from '../../application/store.use-cases';
import { BuyDto } from './dto/store.dto';

// Tienda.
//
// El cliente manda SOLO el sku. Ni precio ni moneda: los pone el catálogo del
// servidor. Si el precio viniera del body, cualquiera compraría por cero — es el
// mismo criterio que en `coins`, donde ningún endpoint acepta una moneda del
// cliente.
@UseGuards(JwtAuthGuard)
@Controller('store')
export class StoreController {
  constructor(
    private readonly getUC: GetStoreUseCase,
    private readonly buyUC: BuyItemUseCase,
  ) {}

  // GET /store → catálogo completo + lo que ya tenés + tus saldos.
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getUC.execute(user.userId);
  }

  // POST /store/buy → cobra y entrega, o falla con un code tipado
  // ('insufficient' | 'already-owned' | 'unknown-sku').
  //
  // Throttle apretado, igual que el cobro diario: mueve saldo. El unique del
  // libro mayor ya impide la doble compra, pero no hay razón para dejar que
  // alguien lo martille.
  @Post('buy')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @HttpCode(200)
  buy(@CurrentUser() user: AuthUser, @Body() dto: BuyDto) {
    return this.buyUC.execute(user.userId, dto.sku);
  }
}
