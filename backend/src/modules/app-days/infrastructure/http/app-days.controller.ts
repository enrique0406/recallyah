import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { IsOptional, Matches } from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { TouchAppDayUseCase } from '../../application/use-cases/app-day.use-cases';
import { todayKey } from '../../../../core/domain/dates';
import { StreakService } from '../../../streak/streak.service';

class TouchDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'day debe ser YYYY-MM-DD' })
  day?: string;
}

@UseGuards(JwtAuthGuard)
@Controller('app-days')
export class AppDaysController {
  constructor(
    private readonly touchUC: TouchAppDayUseCase,
    private readonly streak: StreakService,
  ) {}

  @Post('touch')
  async touch(@CurrentUser() user: AuthUser, @Body() dto: TouchDto) {
    const day = dto.day ?? todayKey();
    const appDays = await this.touchUC.execute(user.userId, day);
    // Racha: protector automático o "en riesgo" (la app muestra el modal).
    const racha = await this.streak.check(user.userId, day);
    const streakSaves = await this.streak.savedDays(user.userId);
    return { appDays, streakSaves, racha };
  }
}
