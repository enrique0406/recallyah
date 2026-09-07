import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { NotificationsService } from '../../application/notifications.service';
import { SubscribeDto } from './dto/subscribe.dto';
import type { Slot } from '../../domain/tz';

const VALID_SLOTS: Slot[] = ['morning', 'evening', 'weekly'];

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  // Feed in-app: notificaciones pendientes del gecko para mostrar como toasts.
  // Trigger de dev (ignorado en producción): ?slot=morning|evening|weekly&force=1
  // fuerza ese slot saltándose la ventana horaria y el cap, para probar.
  @Get('pending')
  async pending(
    @CurrentUser() user: AuthUser,
    @Query('slot') slot?: string,
    @Query('force') force?: string,
  ) {
    const forceSlot =
      process.env.NODE_ENV !== 'production' && force && VALID_SLOTS.includes(slot as Slot)
        ? (slot as Slot)
        : undefined;
    const list = await this.service.getPending(user.userId, forceSlot);
    return {
      notifications: list.map((n) => ({
        id: n.id,
        category: n.category,
        i18nKey: n.i18nKey,
        params: n.params,
        characterId: n.characterId,
      })),
    };
  }

  // Marca una notificación como abierta (para medir CTR por copy).
  @Post(':id/opened')
  async opened(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.service.markOpened(user.userId, id);
    return { ok: true };
  }

  // El usuario descartó el toast con un swipe (lo vio, no lo abrió). No cuenta
  // como open, pero no debe volver a mostrarse.
  @Post(':id/dismissed')
  async dismissed(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.service.markDismissed(user.userId, id);
    return { ok: true };
  }

  // Clave pública VAPID para suscribir el navegador a Web Push.
  @Get('vapid-public-key')
  vapidKey() {
    return { key: this.service.vapidPublicKey() };
  }

  // Registra la suscripción Web Push del navegador del usuario.
  @Post('subscribe')
  async subscribe(@CurrentUser() user: AuthUser, @Body() dto: SubscribeDto) {
    await this.service.subscribe(user.userId, {
      endpoint: dto.endpoint,
      p256dh: dto.keys.p256dh,
      auth: dto.keys.auth,
    });
    return { ok: true };
  }

  // Dev: dispara un push de prueba inmediato (ignorado en producción).
  @Post('test-push')
  async testPush(@CurrentUser() user: AuthUser) {
    if (process.env.NODE_ENV === 'production') return { ok: false };
    const subscriptions = await this.service.sendTestPush(user.userId);
    return { ok: true, subscriptions };
  }
}
