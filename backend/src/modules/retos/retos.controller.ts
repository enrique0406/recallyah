import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../shared/auth/jwt-auth.guard';
import { RETO_TYPES, RetosService, type RetoType } from './retos.service';

export class CreateRetoDto {
  @IsString()
  @MaxLength(60)
  name!: string;

  @IsIn(RETO_TYPES as unknown as string[])
  type!: RetoType;

  @IsOptional()
  @IsInt()
  @Min(1)
  meta?: number;

  @IsIn(['geckcoin', 'gcoin'])
  currency!: 'geckcoin' | 'gcoin';

  @IsInt()
  @Min(1)
  bet!: number;

  @IsInt()
  @Min(2)
  @Max(20)
  maxPlayers!: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDay!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  durationDays?: number;
}

export class JoinRetoDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{4,12}$/)
  code!: string;
}

export class InviteRetoDto {
  @IsString()
  friendId!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('retos')
export class RetosController {
  constructor(private readonly retos: RetosService) {}

  // GET /retos → mis retos (con puntajes) + invitaciones pendientes.
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.retos.list(user.userId);
  }

  @Post()
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRetoDto) {
    return this.retos.create(user.userId, dto);
  }

  @Post('join')
  @HttpCode(200)
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinRetoDto) {
    return this.retos.joinByCode(user.userId, dto.code);
  }

  @Post('invites/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.retos.answerInvite(user.userId, id, true);
  }

  @Post('invites/:id/reject')
  @HttpCode(200)
  reject(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.retos.answerInvite(user.userId, id, false);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.retos.detail(user.userId, id);
  }

  @Post(':id/invite')
  @HttpCode(200)
  invite(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: InviteRetoDto) {
    return this.retos.invite(user.userId, id, dto.friendId);
  }

  // Eliminar (solo el creador): devuelve lo apostado si seguía en juego.
  @Delete(':id')
  @HttpCode(200)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.retos.remove(user.userId, id);
  }

  // Salir: pierde lo apostado (la app muestra antes el modal de confirmación).
  @Post(':id/leave')
  @HttpCode(200)
  leave(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.retos.leave(user.userId, id);
  }
}
