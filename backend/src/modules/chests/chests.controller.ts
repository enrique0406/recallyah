import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AdRewardDto } from '../coins/infrastructure/http/dto/coins.dto';
import { JwtAuthGuard } from '../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../shared/auth/jwt-auth.guard';
import { ChestsService } from './chests.service';

@UseGuards(JwtAuthGuard)
@Controller('chests')
export class ChestsController {
  constructor(private readonly chests: ChestsService) {}

  @Get()
  state(@CurrentUser() user: AuthUser) {
    return this.chests.state(user.userId);
  }

  // POST /chests/ad → 1 cofre común por anuncio visto (tope diario).
  @Post('ad')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  ad(@CurrentUser() user: AuthUser, @Body() dto?: AdRewardDto) {
    return this.chests.grantFromAd(user.userId, dto?.watchId);
  }

  @Post(':id/open')
  @HttpCode(200)
  open(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.chests.open(user.userId, id);
  }
}
