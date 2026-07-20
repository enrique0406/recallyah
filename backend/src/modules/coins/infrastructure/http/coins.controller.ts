import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { ClaimDailyUseCase, GetCoinsUseCase } from '../../application/coins.use-cases';

// Economía de monedas.
//
// Ningún endpoint acepta una MONEDA del cliente, y no es un olvido: el reclamo
// diario acredita geckcoin y punto. gcoin solo entra por un recibo de tienda
// verificado (paso posterior). Si algún día alguien agrega un `currency` al body de
// algo de acá, está abriendo la puerta a acreditar la moneda que se compra con plata.
@UseGuards(JwtAuthGuard)
@Controller('coins')
export class CoinsController {
  constructor(
    private readonly getUC: GetCoinsUseCase,
    private readonly claimUC: ClaimDailyUseCase,
  ) {}

  // GET /coins → saldos + estado de hoy (qué hay para cobrar y si ya se cobró).
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getUC.execute(user.userId);
  }

  // POST /coins/claim → acredita lo del día. Idempotente: el segundo llamado del
  // mismo día devuelve el mismo saldo sin acreditar de nuevo.
  //
  // El throttle es más apretado que el global a propósito: es un endpoint que mueve
  // saldo, y aunque la clave de idempotencia ya impide el doble cobro, no hay razón
  // para dejar que alguien lo martille.
  @Post('claim')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  claim(@CurrentUser() user: AuthUser) {
    return this.claimUC.execute(user.userId);
  }
}
