import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsString, Matches } from 'class-validator';
import { JwtAuthGuard } from '../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../shared/auth/jwt-auth.guard';
import { InventoryService } from './inventory.service';

const KIND_RE = /^[a-z][a-z0-9_]{1,31}$/;

export class BuyConsumableDto {
  @IsString()
  @Matches(KIND_RE)
  kind!: string;

  @IsIn(['geckcoin', 'gcoin'])
  currency!: 'geckcoin' | 'gcoin';

  @IsString()
  @Matches(/^[A-Za-z0-9_-]{8,80}$/)
  purchaseId!: string;
}

export class BuyFondoDto {
  @IsString()
  @Matches(KIND_RE)
  fondoId!: string;

  @IsIn(['geckcoin', 'gcoin'])
  currency!: 'geckcoin' | 'gcoin';
}

export class BuyChestDto {
  @IsIn(['comun', 'morado'])
  kind!: 'comun' | 'morado';

  @IsIn(['geckcoin', 'gcoin'])
  currency!: 'geckcoin' | 'gcoin';

  @IsString()
  @Matches(/^[A-Za-z0-9_-]{8,80}$/)
  purchaseId!: string;
}

export class UsePotionDto {
  @IsString()
  @Matches(KIND_RE)
  kind!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inv: InventoryService) {}

  // GET /inventory → cantidades, poción activa, precios y saldos.
  @Get()
  state(@CurrentUser() user: AuthUser) {
    return this.inv.state(user.userId);
  }

  // POST /inventory/buy → compra un consumible (protector o poción).
  @Post('buy')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @HttpCode(200)
  buy(@CurrentUser() user: AuthUser, @Body() dto: BuyConsumableDto) {
    return this.inv.buy(user.userId, dto.kind, dto.currency, dto.purchaseId);
  }

  // POST /inventory/buy-fondo → fondo para Hábitos (una sola vez).
  @Post('buy-fondo')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @HttpCode(200)
  buyFondo(@CurrentUser() user: AuthUser, @Body() dto: BuyFondoDto) {
    return this.inv.buyFondo(user.userId, dto.fondoId, dto.currency);
  }

  // POST /inventory/buy-chest → cofre sin abrir (la app lo abre enseguida).
  @Post('buy-chest')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @HttpCode(200)
  buyChest(@CurrentUser() user: AuthUser, @Body() dto: BuyChestDto) {
    return this.inv.buyChest(user.userId, dto.kind, dto.currency, dto.purchaseId);
  }

  // POST /inventory/use → activa una poción de XP (8 h).
  @Post('use')
  @HttpCode(200)
  use(@CurrentUser() user: AuthUser, @Body() dto: UsePotionDto) {
    return this.inv.usePotion(user.userId, dto.kind);
  }
}
