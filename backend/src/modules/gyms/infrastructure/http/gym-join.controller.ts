import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { GymJoinService, type RequestStatus } from '../../application/gym-join.service';
import { CurrentGym, GymGuard, GymPerm, type GymContext } from './gym.guard';

const TOKEN_RE = /^[A-Za-z0-9_-]{8,64}$/;

export class GymJoinDto {
  @IsString()
  @Matches(TOKEN_RE)
  token!: string;

  /** true = quiere la rutina del gimnasio. */
  @IsBoolean()
  rutinas!: boolean;

  /** Objetivo elegido en las preguntas del gimnasio. */
  @IsOptional()
  @IsIn(['bajar', 'musculo', 'condicion', 'fuerza', 'salud', 'constancia'])
  objetivo?: string;
}

// Lado de la APP del QR del gimnasio. Solo pide sesión de Recallyah.
@Controller('gym-join')
@UseGuards(JwtAuthGuard)
export class GymJoinController {
  constructor(private readonly join: GymJoinService) {}

  // GET /gym-join/status → el gym ya decidió una solicitud (aprobó/rechazó).
  @Get('status')
  status(@CurrentUser() user: AuthUser) {
    return this.join.status(user.userId);
  }

  @Post('status/:id/seen')
  @HttpCode(204)
  async seen(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.join.markSeen(user.userId, id);
  }

  // GET /gym-join/membership → gimnasio del que es socio y hasta cuándo pagó.
  // Va ANTES de `:token`, si no la ruta `:token` se lo tragaría.
  @Get('membership')
  membership(@CurrentUser() user: AuthUser) {
    return this.join.membership(user.userId);
  }

  @Get(':token')
  preview(@CurrentUser() user: AuthUser, @Param('token') token: string) {
    return this.join.preview(user.userId, token);
  }

  @Post()
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  redeem(@CurrentUser() user: AuthUser, @Body() dto: GymJoinDto) {
    return this.join.redeem(user.userId, dto.token, dto.rutinas, dto.objetivo ?? null);
  }
}

export class ApproveJoinDto {
  /** Vincular a este cliente ya cargado, en vez de crear uno nuevo. */
  @IsOptional()
  @IsUUID()
  memberId?: string;
}

// Lado del PANEL: personas que escanearon el QR pero no están en la lista.
@Controller('gym/requests')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymRequestsController {
  constructor(private readonly join: GymJoinService) {}

  @Get()
  @GymPerm('members:read')
  list(@CurrentGym() gym: GymContext, @Query('status') status?: string) {
    const st: RequestStatus = status === 'approved' || status === 'rejected' ? status : 'pending';
    return this.join.listRequests(gym, st);
  }

  @Get('summary')
  @GymPerm('members:read')
  summary(@CurrentGym() gym: GymContext) {
    return this.join.summary(gym);
  }

  @Get('routines-pending')
  @GymPerm('members:read')
  routinesPending(@CurrentGym() gym: GymContext) {
    return this.join.routinesPending(gym);
  }

  @Post(':id/approve')
  @GymPerm('members:write')
  @HttpCode(200)
  approve(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ApproveJoinDto) {
    return this.join.approve(gym, id, dto.memberId);
  }

  @Post(':id/reject')
  @GymPerm('members:write')
  @HttpCode(200)
  reject(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.join.reject(gym, id);
  }
}
