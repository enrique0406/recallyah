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
import { ItemMetricsUseCase } from '../../application/metrics.use-cases';

// Tope del rango del heatmap: evita que un ?span gigante fuerce un loop
// desmedido (DoS). 730 días = 2 años, de sobra para cualquier vista.
const MAX_SPAN = 730;

@UseGuards(JwtAuthGuard)
@Controller('metrics')
export class MetricsController {
  constructor(private readonly itemUC: ItemMetricsUseCase) {}

  @Get('item/:id')
  item(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('span', new DefaultValuePipe(90), ParseIntPipe) span: number,
  ) {
    const safeSpan = Math.min(Math.max(span, 1), MAX_SPAN);
    return this.itemUC.execute(user.userId, id, safeSpan);
  }
}
