import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AdminBillingService } from '../../application/admin-billing.service';
import { AdminProfileService } from '../../application/admin-profile.service';
import { AdminGeckosService } from '../../application/admin-geckos.service';
import { AdminPetService } from '../../application/admin-pet.service';
import { AdminCoinsService } from '../../application/admin-coins.service';
import { AdminUserListService } from '../../application/admin-user-list.service';
import { UserListQueryDto } from './dto/admin-user-list.dto';
import { GrantProDto, RevokeProDto } from './dto/admin-billing.dto';
import { GrantGeckoDto, RevokeGeckoDto } from './dto/admin-gecko.dto';
import { SetPetPhaseDto } from './dto/admin-pet.dto';
import { AdjustCoinsDto } from './dto/admin-coins.dto';

// Backoffice admin — base. Todo bajo /admin/*, y todo detrás de JwtAuthGuard
// (sesión válida) + AdminGuard (el email de esa sesión tiene el rol que pide la
// ruta; ver shared/auth/admin.guard.ts).
@Controller('admin/users')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminUsersController {
  constructor(
    private readonly adminBilling: AdminBillingService,
    private readonly adminProfile: AdminProfileService,
    private readonly adminGeckos: AdminGeckosService,
    private readonly adminPet: AdminPetService,
    private readonly adminCoins: AdminCoinsService,
    private readonly adminUserList: AdminUserListService,
  ) {}

  // Lista completa de usuarios, con búsqueda parcial (q), filtro por plan,
  // orden y paginación. Solo lectura → admin:read.
  @Get()
  @AdminRoles('admin:read')
  list(@Query() query: UserListQueryDto) {
    return this.adminUserList.list(query);
  }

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

  // Geckos (personajes de racha) que tiene este usuario y cómo los consiguió.
  // Solo lectura: admin:read, igual que /profile.
  @Get(':id/geckos')
  @AdminRoles('admin:read')
  getGeckos(@Param('id') id: string) {
    return this.adminGeckos.listGeckos(id);
  }

  // Da un gecko a mano (testing), sin pasar por streak ni coins. Igual que
  // grant-pro, queda como UserItem con source='manual' + AuditLog.
  @Post(':id/grant-gecko')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  grantGecko(@Param('id') id: string, @CurrentUser() admin: AuthUser, @Body() dto: GrantGeckoDto) {
    return this.adminGeckos.grantGecko(id, admin.userId, dto.type, dto.reason);
  }

  // Solo revoca un gecko con source='manual'. Si se compró con monedas, el
  // servicio rechaza — eso no se desarma desde el backoffice.
  @Post(':id/revoke-gecko')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  revokeGecko(@Param('id') id: string, @CurrentUser() admin: AuthUser, @Body() dto: RevokeGeckoDto) {
    return this.adminGeckos.revokeGecko(id, admin.userId, dto.type, dto.reason);
  }

  // Estado de la mascota (huevo/nacido, fase, puntos). Solo lectura.
  @Get(':id/pet')
  @AdminRoles('admin:read')
  getPet(@Param('id') id: string) {
    return this.adminPet.getPet(id);
  }

  // Salta a mano a la fase pedida (1/2/3) del gecko actual, sin completar
  // hábitos de verdad. Ver el aviso sobre RecalcPetPointsUseCase en
  // AdminPetService: en cuentas con actividad real, el próximo palomeo puede
  // recalcular y pisar este avance.
  @Post(':id/set-pet-phase')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  setPetPhase(@Param('id') id: string, @CurrentUser() admin: AuthUser, @Body() dto: SetPetPhaseDto) {
    return this.adminPet.setPhase(id, admin.userId, dto.fase, dto.reason, dto.tipo);
  }

  // Recarga (o descuenta, con delta negativo) geckcoin/gcoin a mano. Pasa por
  // CoinsRepository.credit — nunca toca coin_balances directo.
  @Post(':id/adjust-coins')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  adjustCoins(@Param('id') id: string, @CurrentUser() admin: AuthUser, @Body() dto: AdjustCoinsDto) {
    return this.adminCoins.adjustCoins(id, admin.userId, dto.currency, dto.delta, dto.reason);
  }
}
