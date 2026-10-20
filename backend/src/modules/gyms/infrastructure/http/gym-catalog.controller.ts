import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { GymCatalogService } from '../../application/gym-catalog.service';
import { BranchDto, BranchPlanDto, PlanDto } from './dto/gym.dto';
import { CurrentGym, GymGuard, GymPerm, type GymContext } from './gym.guard';

/** Sedes del gym: las ve todo el personal que maneja socios; las edita el dueño. */
@Controller('gym/branches')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymBranchesController {
  constructor(private readonly catalog: GymCatalogService) {}

  @Get()
  @GymPerm('members:read')
  list(@CurrentGym() gym: GymContext) {
    return this.catalog.branches(gym);
  }

  @Post()
  @GymPerm('gym:edit')
  create(@CurrentGym() gym: GymContext, @Body() dto: BranchDto) {
    return this.catalog.createBranch(gym, dto);
  }

  @Put(':id')
  @GymPerm('gym:edit')
  update(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: BranchDto) {
    return this.catalog.updateBranch(gym, id, dto);
  }

  @Put(':id/plan')
  @GymPerm('gym:edit')
  setPlan(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: BranchPlanDto) {
    return this.catalog.setBranchPlan(gym, id, dto.plan);
  }
}

/** Planes de membresía: el entrenador los ve; dueño y encargado los editan. */
@Controller('gym/plans')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymPlansController {
  constructor(private readonly catalog: GymCatalogService) {}

  @Get()
  @GymPerm('members:read')
  list(@CurrentGym() gym: GymContext) {
    return this.catalog.plans(gym);
  }

  @Post()
  @GymPerm('plans:write')
  create(@CurrentGym() gym: GymContext, @Body() dto: PlanDto) {
    return this.catalog.createPlan(gym, dto);
  }

  @Put(':id')
  @GymPerm('plans:write')
  update(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: PlanDto) {
    return this.catalog.updatePlan(gym, id, dto);
  }

  @Delete(':id')
  @GymPerm('plans:write')
  remove(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.catalog.removePlan(gym, id);
  }
}
