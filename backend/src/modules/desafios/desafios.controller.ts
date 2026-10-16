import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../shared/auth/jwt-auth.guard';
import { DesafiosService } from './desafios.service';
import { DuoService } from './duo.service';

class DuoInviteDto {
  @IsString()
  @MaxLength(64)
  friendId!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('desafios')
export class DesafiosController {
  constructor(
    private readonly desafios: DesafiosService,
    private readonly duos: DuoService,
  ) {}

  // ── Dúo ── (rutas de 2+ segmentos: no chocan con :id/claim)
  // GET /desafios/duo → dúo de la semana + invitaciones recibidas.
  @Get('duo')
  duo(@CurrentUser() user: AuthUser) {
    return this.duos.get(user.userId);
  }

  @Post('duo/invite')
  @HttpCode(200)
  duoInvite(@CurrentUser() user: AuthUser, @Body() dto: DuoInviteDto) {
    return this.duos.invite(user.userId, dto.friendId);
  }

  @Post('duo/:id/accept')
  @HttpCode(200)
  duoAccept(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.duos.answer(user.userId, id, true);
  }

  @Post('duo/:id/reject')
  @HttpCode(200)
  duoReject(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.duos.answer(user.userId, id, false);
  }

  @Post('duo/:id/cancel')
  @HttpCode(200)
  duoCancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.duos.cancel(user.userId, id);
  }

  @Post('duo/:id/claim')
  @HttpCode(200)
  duoClaim(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.duos.claim(user.userId, id);
  }

  // GET /desafios → los 3 diarios de hoy + el semanal, con su progreso.
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.desafios.list(user.userId);
  }

  // POST /desafios/:id/claim → cofre del desafío cumplido (una vez por período).
  @Post(':id/claim')
  @HttpCode(200)
  claim(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.desafios.claim(user.userId, id);
  }
}
