import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AdminBillingService } from '../../application/admin-billing.service';
import { AdminProfileService } from '../../application/admin-profile.service';
import { GrantProDto, RevokeProDto } from './dto/admin-billing.dto';

// Backoffice admin — base. Todo bajo /admin/*, y todo detrás de JwtAuthGuard
// (sesión válida) + AdminGuard (el email de esa sesión tiene el rol que pide la
// ruta; ver shared/auth/admin.guard.ts).
@Controller('admin/users')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminUsersController {
  constructor(
    private readonly adminBilling: AdminBillingService,
    private readonly adminProfile: AdminProfileService,
  ) {}

  // ':id' acá acepta el id real O el email (búsqueda del backoffice). Las dos
  // rutas de mutación de abajo, en cambio, exigen el id ya resuelto (lo
  // devuelve esta misma respuesta en `userId`).
  @Get(':id/subscription')
  @AdminRoles('admin:billing')
  getSubscription(@Param('id') id: string) {
    return this.adminBilling.getSubscriptionStatus(id);
  }

  // Perfil de solo lectura (streak, coins, #activos, última actividad). Rol
  // admin:read: no mueve plan ni plata, no hace falta admin:billing.
  @Get(':id/profile')
  @AdminRoles('admin:read')
  getProfile(@Param('id') id: string) {
    return this.adminProfile.getProfile(id);
  }

  // Da Pro a mano (testers, cuentas de soporte). SIEMPRE crea/actualiza una
  // Subscription source='manual' — nunca toca una real de apple/google.
  @Post(':id/grant-pro')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  grantPro(@Param('id') id: string, @CurrentUser() admin: AuthUser, @Body() dto: GrantProDto) {
    return this.adminBilling.grantPro(id, admin.userId, dto.durationDays, dto.reason);
  }

  // Solo revoca el Pro manual (source='manual'). Si la suscripción activa es de
  // apple/google, el servicio rechaza con un error claro: eso se cancela desde la
  // tienda, no desde acá.
  @Post(':id/revoke-pro')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  revokePro(@Param('id') id: string, @CurrentUser() admin: AuthUser, @Body() dto: RevokeProDto) {
    return this.adminBilling.revokePro(id, admin.userId, dto.reason);
  }
}
