import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { ToggleCompletionDto } from './dto/toggle.dto';
import { SetCompletionDto } from './dto/set.dto';
import {
  SetCompletionUseCase,
  ToggleCompletionUseCase,
} from '../../application/use-cases/completion.use-cases';
import { todayKey } from '../../../../core/domain/dates';

@UseGuards(JwtAuthGuard)
@Controller('completions')
export class CompletionsController {
  constructor(
    private readonly toggleUC: ToggleCompletionUseCase,
    private readonly setUC: SetCompletionUseCase,
  ) {}

  @Post('toggle')
  toggle(@CurrentUser() user: AuthUser, @Body() dto: ToggleCompletionDto) {
    return this.toggleUC.execute(user.userId, dto.itemId, dto.day ?? todayKey());
  }

  @Post('set')
  set(@CurrentUser() user: AuthUser, @Body() dto: SetCompletionDto) {
    return this.setUC.execute(user.userId, {
      itemId: dto.itemId,
      day: dto.day ?? todayKey(),
      count: dto.count,
      timerEndsAt:
        dto.timerEndsAt === undefined
          ? undefined
          : dto.timerEndsAt === null
            ? null
            : new Date(dto.timerEndsAt),
    });
  }
}
