import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { ToggleCompletionDto } from './dto/toggle.dto';
import { SetCompletionCountDto } from './dto/set-count.dto';
import {
  SetCompletionCountUseCase,
  ToggleCompletionUseCase,
} from '../../application/use-cases/completion.use-cases';
import { todayKey } from '../../../../core/domain/dates';

@UseGuards(JwtAuthGuard)
@Controller('completions')
export class CompletionsController {
  constructor(
    private readonly toggleUC: ToggleCompletionUseCase,
    private readonly setCountUC: SetCompletionCountUseCase,
  ) {}

  @Post('toggle')
  toggle(@CurrentUser() user: AuthUser, @Body() dto: ToggleCompletionDto) {
    return this.toggleUC.execute(user.userId, dto.itemId, dto.day ?? todayKey());
  }

  // Hábitos con varias veces/día: fija el contador del día (0 = borra).
  @Post('set')
  setCount(@CurrentUser() user: AuthUser, @Body() dto: SetCompletionCountDto) {
    return this.setCountUC.execute(
      user.userId,
      dto.itemId,
      dto.day ?? todayKey(),
      dto.count,
      dto.timerEndsAt === undefined
        ? undefined
        : dto.timerEndsAt === null
          ? null
          : new Date(dto.timerEndsAt),
    );
  }
}
