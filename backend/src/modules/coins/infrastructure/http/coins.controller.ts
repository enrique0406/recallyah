import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import {
  ClaimAdRewardUseCase,
  ClaimDailyUseCase,
  DoubleWithAdUseCase,
  GetCoinsUseCase,
} from '../../application/coins.use-cases';
import { AdRewardDto } from './dto/coins.dto';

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
    private readonly adUC: DoubleWithAdUseCase,
    private readonly adRewardUC: ClaimAdRewardUseCase,
  ) {}

  // GET /coins → saldos + el día CERRADO pendiente de cobro (si lo hay).
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getUC.execute(user.userId);
  }

  // POST /coins/claim → acepta las monedas del día cerrado. Idempotente: el segundo
  // llamado devuelve el mismo saldo sin acreditar de nuevo.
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

  // POST /coins/ad-bonus → duplica lo cobrado del día tras ver un anuncio.
  //
  // Detrás de la bandera ADS_ENABLED: mientras el anuncio real no exista, este
  // endpoint responde 403. Si no, sería un botón que regala monedas.
  @Post('ad-bonus')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @HttpCode(200)
  adBonus(@CurrentUser() user: AuthUser) {
    return this.adUC.execute(user.userId);
  }

  // POST /coins/ad-reward → +AD_REWARD_GECKCOIN por cada anuncio visto.
  // Sin tope diario. `watchId` hace idempotente ESE visionado (reintento ≠
  // anuncio nuevo). Detrás de ADS_ENABLED. El throttle deja farmear viendo
  // anuncios seguidos (~30s) sin abrir la puerta a un martillo de API.
  @Post('ad-reward')
  @Throttle({ default: { ttl: 60000, limit: 30 } })
  @HttpCode(200)
  adReward(@CurrentUser() user: AuthUser, @Body() dto?: AdRewardDto) {
    return this.adRewardUC.execute(user.userId, dto?.watchId);
  }
}
