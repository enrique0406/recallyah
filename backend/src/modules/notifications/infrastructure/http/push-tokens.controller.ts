import { Body, Controller, Delete, HttpCode, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { NotificationsService } from '../../application/notifications.service';
import { RegisterPushTokenDto, DeletePushTokenDto } from './dto/push-token.dto';

// Tokens de push nativo (Expo) de los dispositivos móviles del usuario.
//   POST   /push-tokens  → registra el token del dispositivo (al abrir la app)
//   DELETE /push-tokens  → lo elimina (al cerrar sesión en ese dispositivo)
@UseGuards(JwtAuthGuard)
@Controller('push-tokens')
export class PushTokensController {
  constructor(private readonly service: NotificationsService) {}

  @Post()
  async register(@CurrentUser() user: AuthUser, @Body() dto: RegisterPushTokenDto) {
    await this.service.savePushToken(user.userId, dto.token, dto.platform);
    return { ok: true };
  }

  @Delete()
  @HttpCode(200)
  async remove(@CurrentUser() user: AuthUser, @Body() dto: DeletePushTokenDto) {
    await this.service.deletePushToken(dto.token);
    return { ok: true };
  }
}
