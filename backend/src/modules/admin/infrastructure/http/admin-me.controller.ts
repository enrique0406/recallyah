import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import type { AdminRegion, AdminRole } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentAdminRegion } from '../../../../shared/auth/admin-region.decorator';

// Qué puede hacer quien está logueado: el panel esconde lo que no le toca.
@Controller('admin/me')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminMeController {
  @Get()
  @AdminRoles('admin:read')
  me(@Req() req: { adminRoles?: AdminRole[] }, @CurrentAdminRegion() region: AdminRegion | null) {
    return { roles: req.adminRoles ?? [], region };
  }
}
