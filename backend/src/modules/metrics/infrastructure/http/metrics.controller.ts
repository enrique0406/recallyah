import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import {
  ItemMetricsUseCase,
  PetMetricsUseCase,
} from '../../application/metrics.use-cases';

@UseGuards(JwtAuthGuard)
@Controller('metrics')
export class MetricsController {
  constructor(
    private readonly itemUC: ItemMetricsUseCase,
    private readonly petUC: PetMetricsUseCase,
  ) {}

  @Get('item/:id')
  item(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('span', new DefaultValuePipe(90), ParseIntPipe) span: number,
  ) {
    return this.itemUC.execute(user.userId, id, span);
  }

  @Get('pet')
  pet(@CurrentUser() user: AuthUser) {
    return this.petUC.execute(user.userId);
  }
}
