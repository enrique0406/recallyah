import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import {
  BuyGcoinUseCase,
  ConvertUseCase,
  GetDivisasUseCase,
} from '../../application/divisas.use-cases';
import { BuyGcoinDto, ConvertDto } from './dto/divisas.dto';

// Divisas: recarga de gcoin (IAP) y cambio gcoin → geckcoin.
//
// Igual que /coins, ningún endpoint acepta una MONEDA del cliente ni MONTOS: el
// cambio resuelve el pack por id contra el catálogo del servidor, y la compra saca
// el producto del recibo verificado. Mover eso al body abriría la puerta a
// acreditar la moneda que se compra con plata.
@UseGuards(JwtAuthGuard)
@Controller('divisas')
export class DivisasController {
  constructor(
    private readonly getUC: GetDivisasUseCase,
    private readonly convertUC: ConvertUseCase,
    private readonly buyUC: BuyGcoinUseCase,
  ) {}

  // GET /divisas → saldos + packs IAP de gcoin + packs de cambio.
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getUC.execute(user.userId);
  }

  // POST /divisas/convert → cambia gcoin por geckcoin (una sola vía). Idempotente
  // por clientKey. Throttle apretado: mueve saldo.
  @Post('convert')
  @Throttle({ default: { ttl: 60000, limit: 15 } })
  @HttpCode(200)
  convert(@CurrentUser() user: AuthUser, @Body() dto: ConvertDto) {
    return this.convertUC.execute(user.userId, dto.packId, dto.clientKey);
  }

  // POST /divisas/buy-gcoin → acredita gcoin verificando la compra en RevenueCat.
  // Camino de pull: el cliente lo llama apenas Apple/Play confirma el pago, para
  // no depender solo del webhook (que en sandbox de TestFlight llegaba y se
  // descartaba). Si hay REVENUECAT_SECRET_KEY, está prendido.
  @Post('buy-gcoin')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  buyGcoin(@CurrentUser() user: AuthUser, @Body() dto: BuyGcoinDto) {
    return this.buyUC.execute(user.userId, { platform: dto.platform, receipt: dto.receipt });
  }
}
