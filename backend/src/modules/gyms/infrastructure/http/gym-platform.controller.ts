import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import type { AdminRegion, AdminRole } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentAdminRegion } from '../../../../shared/auth/admin-region.decorator';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import { localNow } from '../../../../core/domain/tz';
import { GymPlatformService } from '../../application/gym-platform.service';
import { GymSettingsService } from '../../application/gym-settings.service';

class PlanDto {
  @IsOptional() @IsString() @MaxLength(16) code?: string;
  @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsInt() @Min(1) maxMembers?: number | null;
  @IsOptional() @IsInt() @Min(0) priceCrcFounder?: number;
  @IsOptional() @IsInt() @Min(0) priceMxnFounder?: number;
  @IsOptional() @IsInt() @Min(0) priceCrcNormal?: number;
  @IsOptional() @IsInt() @Min(0) priceMxnNormal?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class PaymentDto {
  @IsOptional() @IsInt() @Min(1) @Max(24) months?: number;
  @IsOptional() @IsInt() @Min(0) amount?: number;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

class BranchPlanCodeDto {
  @IsString() @MaxLength(16) plan!: string;
}

/** Panel de gimnasios del backoffice: negocios, planes que se les cobra y cobros recibidos. */
@Controller('admin/gym-board')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminGymBoardController {
  constructor(
    private readonly platform: GymPlatformService,
    private readonly settings: GymSettingsService,
  ) {}

  // El dinero (precios, cobros, totales) solo lo ve el dueño de Recallyah.
  @Get()
  @AdminRoles('admin:gyms')
  board(@Req() req: { adminRoles?: AdminRole[] }, @CurrentAdminRegion() region: AdminRegion | null) {
    return this.platform.board((tz) => localNow(tz).day, { region, money: !!req.adminRoles?.includes('admin:owner') });
  }

  @Post('plans')
  @AdminRoles('admin:owner')
  createPlan(@Body() dto: PlanDto) {
    return this.platform.createPlan(dto);
  }

  @Patch('plans/:id')
  @AdminRoles('admin:owner')
  updatePlan(@Param('id') id: string, @Body() dto: PlanDto) {
    return this.platform.updatePlan(id, dto);
  }

  @Delete('plans/:id')
  @AdminRoles('admin:owner')
  deletePlan(@Param('id') id: string) {
    return this.platform.deletePlan(id);
  }

  @Post(':id/branches/:branchId/plan')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async branchPlan(
    @Param('id') id: string,
    @Param('branchId') branchId: string,
    @Body() dto: BranchPlanCodeDto,
    @CurrentAdminRegion() region: AdminRegion | null,
    @CurrentUser() user: AuthUser,
  ) {
    await this.settings.assertGymInRegion(id, region);
    return this.platform.setBranchPlan(id, branchId, dto.plan, user.email);
  }

  @Post(':id/payment')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async payment(
    @Param('id') id: string,
    @Body() dto: PaymentDto,
    @CurrentUser() user: AuthUser,
    @Req() req: { adminRoles?: AdminRole[] },
    @CurrentAdminRegion() region: AdminRegion | null,
  ) {
    await this.settings.assertGymInRegion(id, region);
    // Un encargado regional no fija montos: se cobra el precio del plan.
    const isOwner = !!req.adminRoles?.includes('admin:owner');
    return this.platform.registerPayment(id, user.email, isOwner ? dto : { months: dto.months, note: dto.note }, (tz) => localNow(tz).day);
  }
}
