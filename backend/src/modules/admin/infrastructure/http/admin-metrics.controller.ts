import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { AdminMetricsService } from '../../application/admin-metrics.service';

// Métricas agregadas del producto. Todo solo lectura → admin:read.
@Controller('admin/metrics')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminMetricsController {
  constructor(private readonly metrics: AdminMetricsService) {}

  // Panel: totales de usuarios, actividad, Pro, rachas, contenido.
  @Get('summary')
  @AdminRoles('admin:read')
  summary() {
    return this.metrics.summary();
  }

  // Inicio: números sencillos con filtro de fechas (YYYY-MM-DD).
  @Get('inicio')
  @AdminRoles('admin:read')
  inicio(@Query('from') from = '', @Query('to') to = '') {
    return this.metrics.inicio(from, to);
  }

  // Serie diaria de altas y usuarios activos.
  @Get('growth')
  @AdminRoles('admin:read')
  growth(@Query('days', new DefaultValuePipe(30), ParseIntPipe) days: number) {
    return this.metrics.growth(days);
  }

  // Free/Pro, suscriptores, e ingresos estimados netos de comisión de tienda.
  @Get('monetization')
  @AdminRoles('admin:owner')
  monetization() {
    return this.metrics.monetization();
  }

  // Economía de gcoin/geckcoin: circulación, emisión, gasto y movimientos.
  @Get('economy')
  @AdminRoles('admin:owner')
  economy() {
    return this.metrics.economy();
  }

  // Rachas, hábitos y distribución de constancia.
  @Get('engagement')
  @AdminRoles('admin:read')
  engagement() {
    return this.metrics.engagement();
  }
}
