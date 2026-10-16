import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsIn, Matches } from 'class-validator';
import { JwtAuthGuard } from '../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../shared/auth/jwt-auth.guard';
import { StreakService } from './streak.service';

export class SaveStreakDto {
  @IsIn(['video', 'geckcoin', 'gcoin'])
  method!: 'video' | 'geckcoin' | 'gcoin';

  // Día LOCAL de hoy del cliente (igual que app-days/touch).
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  today!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('streak')
export class StreakController {
  constructor(private readonly streak: StreakService) {}

  // POST /streak/save → salva el día perdido (video 1/semana o pagando).
  @Post('save')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  save(@CurrentUser() user: AuthUser, @Body() dto: SaveStreakDto) {
    return this.streak.save(user.userId, dto.today, dto.method);
  }
}
