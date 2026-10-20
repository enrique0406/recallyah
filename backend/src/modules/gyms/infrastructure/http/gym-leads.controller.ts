import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import { GymLeadsService } from '../../application/gym-leads.service';
import type { LeadInput } from '../../application/gym-leads.service';

/** Hoja de seguimiento de gimnasios contactados (dueños + encargados CR/MX). */
@Controller('admin/gym-leads')
@UseGuards(JwtAuthGuard, AdminGuard)
@AdminRoles('admin:gyms')
export class AdminGymLeadsController {
  constructor(private readonly leads: GymLeadsService) {}

  @Get()
  list(@Query('country') country?: string) {
    return this.leads.list(country === 'CR' || country === 'MX' ? country : undefined);
  }

  @Post()
  create(@Body() body: LeadInput, @CurrentUser() user: AuthUser) {
    return this.leads.create(body ?? {}, user.email);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: LeadInput, @CurrentUser() user: AuthUser) {
    return this.leads.update(id, body ?? {}, user.email);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id') id: string) {
    return this.leads.remove(id);
  }
}
