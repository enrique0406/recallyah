import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsString, Matches } from 'class-validator';
import { JwtAuthGuard } from '../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../shared/auth/jwt-auth.guard';
import { AVATARS, FriendsService, type Avatar } from './friends.service';

export class AcceptFriendDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{6,24}$/)
  code!: string;
}

export class AvatarDto {
  @IsIn(AVATARS as unknown as string[])
  avatar!: Avatar;
}

@UseGuards(JwtAuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private readonly friends: FriendsService) {}

  // GET /friends → mi código de enlace, mi foto y mis amigos.
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.friends.list(user.userId);
  }

  // POST /friends/accept → abrió el enlace de alguien: quedan amigos.
  @Post('accept')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Body() dto: AcceptFriendDto) {
    return this.friends.accept(user.userId, dto.code);
  }

  // PUT /friends/avatar → foto de perfil (uno de los 4 personajes, gratis).
  @Put('avatar')
  avatar(@CurrentUser() user: AuthUser, @Body() dto: AvatarDto) {
    return this.friends.setAvatar(user.userId, dto.avatar);
  }

  // GET /friends/me → su propio resumen (Ajustes).
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.friends.me(user.userId);
  }

  @Get(':id')
  profile(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.friends.profile(user.userId, id);
  }

  // POST /friends/:id/add → agregar como amigo a alguien de su liga.
  @Post(':id/add')
  @HttpCode(200)
  add(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.friends.add(user.userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.friends.remove(user.userId, id);
  }
}
