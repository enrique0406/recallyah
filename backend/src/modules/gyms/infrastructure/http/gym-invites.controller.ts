import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { GymInvitesService } from '../../application/gym-invites.service';
import { StaffDto } from './dto/gym.dto';
import { CurrentGym, GymGuard, GymPerm, type GymContext } from './gym.guard';

/** Invitar al equipo (dueño; el encargado solo entrenadores). */
@Controller('gym/invites')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymInvitesController {
  constructor(private readonly invites: GymInvitesService) {}

  @Get()
  @GymPerm('staff:write')
  list(@CurrentGym() gym: GymContext) {
    return this.invites.list(gym);
  }

  @Post('access')
  @GymPerm('staff:write')
  @Throttle({ default: { limit: 20, ttl: 3_600_000 } })
  access(@CurrentGym() gym: GymContext, @Body() dto: StaffDto) {
    return this.invites.createAccess(gym, dto);
  }

  @Post()
  @GymPerm('staff:write')
  invite(@CurrentGym() gym: GymContext, @Body() dto: StaffDto) {
    return this.invites.invite(gym, dto);
  }

  @Post(':id/resend')
  @GymPerm('staff:write')
  @HttpCode(200)
  resend(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.invites.resend(gym, id);
  }

  @Delete(':id')
  @GymPerm('staff:write')
  revoke(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.invites.revoke(gym, id);
  }
}

class AcceptInviteDto {
  @IsOptional()
  @IsString()
  @MaxLength(72)
  password?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

/** El enlace del correo: sin sesión (todavía no tiene cuenta). */
@Controller('gym-invites')
@Throttle({ default: { ttl: 60000, limit: 20 } })
export class PublicGymInvitesController {
  constructor(private readonly invites: GymInvitesService) {}

  @Get(':token')
  preview(@Param('token') token: string) {
    return this.invites.preview(token);
  }

  @Post(':token/accept')
  @HttpCode(200)
  accept(@Param('token') token: string, @Body() dto: AcceptInviteDto) {
    return this.invites.accept(token, dto);
  }
}
