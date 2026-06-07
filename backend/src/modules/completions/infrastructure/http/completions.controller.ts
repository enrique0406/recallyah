import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { ToggleCompletionDto } from './dto/toggle.dto';
import { ToggleCompletionUseCase } from '../../application/use-cases/completion.use-cases';
import { todayKey } from '../../../../core/domain/dates';

@UseGuards(JwtAuthGuard)
@Controller('completions')
export class CompletionsController {
  constructor(private readonly toggleUC: ToggleCompletionUseCase) {}

  @Post('toggle')
  toggle(@CurrentUser() user: AuthUser, @Body() dto: ToggleCompletionDto) {
    return this.toggleUC.execute(user.userId, dto.itemId, dto.day ?? todayKey());
  }
}
