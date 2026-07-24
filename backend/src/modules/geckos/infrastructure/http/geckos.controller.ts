import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { BuyGeckoUseCase, GetGeckosUseCase } from '../../application/geckos.use-cases';
import { BuyGeckoDto } from './dto/geckos.dto';

// Personajes de racha (geckos). El cliente manda SOLO tipo + moneda; precio y
// descuento los pone el servidor, igual que la tienda y las divisas.
@UseGuards(JwtAuthGuard)
@Controller('geckos')
export class GeckosController {
  constructor(
    private readonly getUC: GetGeckosUseCase,
    private readonly buyUC: BuyGeckoUseCase,
  ) {}

  // GET /geckos → geckos comprados + precio + saldos.
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getUC.execute(user.userId);
  }

  // POST /geckos/buy → cobra y desbloquea, o falla con un code tipado
  // ('insufficient' | 'already-owned' | 'unknown-gecko'). Throttle apretado: mueve
  // saldo (el unique del libro mayor ya impide la doble compra).
  @Post('buy')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @HttpCode(200)
  buy(@CurrentUser() user: AuthUser, @Body() dto: BuyGeckoDto) {
    return this.buyUC.execute(user.userId, dto.type, dto.currency);
  }
}
