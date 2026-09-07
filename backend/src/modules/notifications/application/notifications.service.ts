import { Inject, Injectable, Logger } from '@nestjs/common';
import { GeckoDeciderService } from '../domain/gecko-decider.service';
import { ContextBuilderService } from './context-builder.service';
import {
  NotificationRevalidatorService,
  VOLATILE_NOTIFICATION_CATEGORIES,
} from '../domain/notification-revalidator.service';
import { PushDeliveryService } from '../infrastructure/push/push-delivery.service';
import { ExpoPushService } from '../infrastructure/push/expo-push.service';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
  type PendingEvent,
  type WebPushSub,
} from '../domain/notification.repository.port';
import { MAX_PUSHES_PER_DAY, type GeckoNotification } from '../domain/notification.types';
import { localNow, slotForHour, isQuietHour, type Slot } from '../domain/tz';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly decider: GeckoDeciderService,
    private readonly builder: ContextBuilderService,
    private readonly revalidator: NotificationRevalidatorService,
    private readonly push: PushDeliveryService,
    private readonly expoPush: ExpoPushService,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {}

  // Corre un slot para un usuario: arma contexto, persiste skins nuevos, decide
  // y (si hay algo) registra el evento + actualiza cursor/cap. Devuelve el id del
  // evento creado o null. Es el punto único que comparten scheduler y endpoint.
  //
  // `dedupe` (default true): sella el evento con un slotKey único por
  // (usuario, día local, slot). Si dos llamadas corren a la vez —dos polls del
  // feed, o cron + feed—, la segunda choca con P2002 al grabar y sale sin crear
  // nada ni tocar el cap. Se apaga solo en el forceSlot de dev, que necesita
  // producir un evento en cada disparo.
  async runSlotForUser(
    userId: string,
    slot: Slot,
    deliverPush = false,
    dedupe = true,
  ): Promise<string | null> {
    // EL CAP SE MIRA PRIMERO. Antes se evaluaba dentro del decider, o sea DESPUÉS
    // de `build()` — que son 6 queries más el historial de completions. Como el
    // feed in-app llama acá en cada poll (cada 3 min, durante las ~5 horas de
    // franja), con el cupo agotado se armaba el contexto entero para tirarlo:
    // ~600 queries por día y por usuario, de puro trámite.
    //
    // Cuesta dos selects de una fila (meta + estado) contra los ~7 que evita.
    const meta = await this.repo.getUserMeta(userId);
    if (!meta) return null;
    const today = localNow(meta.timezone).day;
    const state = await this.repo.getState(userId);
    // El cupo es por día LOCAL: si el contador quedó de ayer, arranca en cero.
    const sentToday = state.lastSlotDay === today ? state.pushesSentToday : 0;
    if (sentToday >= MAX_PUSHES_PER_DAY) return null;

    const built = await this.builder.build(userId);
    if (!built) return null;
    const { ctx, newlyUnlockedSkins } = built;
    ctx.pushesSentToday = sentToday;

    const notif = this.pick(ctx, slot);

    // Los skins recién cruzados se persisten aunque el slot no envíe nada, y
    // después de decidir, para que el morning de skin_unlock alcance a
    // dispararse una vez.
    //
    // Salir temprano por el cap NO los pierde: `UserSkin` no es la colección que
    // ve el usuario (esa se deriva de los puntos, y la tabla no se lee fuera de
    // este módulo) sino un marcador de "ya lo celebré". Sin marcar, el skin se
    // vuelve a detectar en el próximo slot con cupo y ahí SÍ se celebra. Antes
    // pasaba lo contrario: un skin cruzado con el cupo agotado se marcaba igual y
    // se perdía la celebración para siempre.
    for (const skin of newlyUnlockedSkins) {
      await this.repo.unlockSkin(userId, skin);
    }

    if (!notif) return null;

    const slotKey = dedupe ? `${today}:${slot}` : null;
    const eventId = await this.repo.recordEvent(userId, notif, ctx.characterId, slotKey);
    // null = otro poll simultáneo ya emitió este slot. No tocamos el cap ni
    // entregamos push: de eso se encarga la llamada que sí grabó.
    if (!eventId) return null;
    await this.repo.saveState(userId, {
      variantCursor: ctx.variantCursor,
      pushesSentToday: sentToday + 1,
      lastSlotDay: today,
    });
    // Solo el barrido del cron entrega push. Se entrega por ambos transportes:
    // Web Push (PWA) y Expo (nativo); cada uno no-opera si el usuario no tiene
    // suscripciones/tokens de ese tipo. Si llegó a ALGÚN lado, el evento se marca
    // `pushedAt` y el feed in-app ya NO lo muestra como toast: el usuario lo
    // recibió en la bandeja. Si no llegó a ningún lado, el toast queda de respaldo.
    if (deliverPush) {
      const [web, native] = await Promise.all([
        this.push.sendToUser(userId, notif, ctx.characterId, ctx.locale, eventId),
        this.expoPush.sendToUser(userId, notif, ctx.characterId, ctx.locale, eventId),
      ]);
      if (web || native) await this.repo.markPushed(userId, eventId);
    }
    return eventId;
  }

  private pick(ctx: Parameters<GeckoDeciderService['decideMorningSlot']>[0], slot: Slot): GeckoNotification | null {
    switch (slot) {
      case 'morning':
        return this.decider.decideMorningSlot(ctx);
      case 'evening':
        return this.decider.decideEveningSlot(ctx);
      case 'weekly':
        return this.decider.decideWeeklySlot(ctx);
      default:
        return null;
    }
  }

  // Feed in-app: notificaciones del día sin abrir. Si no hay ninguna y la hora
  // local cae en un slot, computa ese slot al vuelo (así funciona sin push ni
  // cron corriendo) y vuelve a leer.
  //
  // forceSlot (SOLO dev): corre ese slot ignorando la ventana horaria y
  // reseteando el cap diario, para probar el flujo completo a cualquier hora.
  async getPending(userId: string, forceSlot?: Slot): Promise<PendingEvent[]> {
    const meta = await this.repo.getUserMeta(userId);
    if (!meta) return [];
    const now = localNow(meta.timezone);

    if (forceSlot) {
      // Resetea el cap del día para que cada disparo de prueba produzca algo
      // (la rotación de variantes se conserva para ver copys distintos).
      const state = await this.repo.getState(userId);
      await this.repo.saveState(userId, {
        variantCursor: state.variantCursor,
        pushesSentToday: 0,
        lastSlotDay: null,
      });
      try {
        await this.runSlotForUser(userId, forceSlot, false, false); // dev: sin dedupe
      } catch (e) {
        this.logger.warn(`getPending forceSlot falló para ${userId}: ${String(e)}`);
      }
      return this.revalidatePending(
        userId,
        await this.repo.listPendingToday(userId, now.day, meta.timezone),
      );
    }

    let pending = await this.revalidatePending(
      userId,
      await this.repo.listPendingToday(userId, now.day, meta.timezone),
    );
    if (pending.length === 0 && !isQuietHour(now.hour)) {
      const slot = slotForHour(now);
      if (slot) {
        try {
          await this.runSlotForUser(userId, slot);
          pending = await this.revalidatePending(
            userId,
            await this.repo.listPendingToday(userId, now.day, meta.timezone),
          );
        } catch (e) {
          this.logger.warn(`getPending compute-now falló para ${userId}: ${String(e)}`);
        }
      }
    }
    return pending;
  }

  // Recalcula las cifras de cada pendiente contra el estado ACTUAL del usuario y
  // descarta (supersede) los avisos cuya premisa ya no se cumple — un hábito que
  // se borró, un día que ya se completó. El contexto se arma UNA sola vez, y solo
  // si hay al menos un evento con cifras que puedan haber envejecido: un feed
  // lleno de milestones no paga las ~6 queries del builder.
  private async revalidatePending(
    userId: string,
    pending: PendingEvent[],
  ): Promise<PendingEvent[]> {
    if (pending.length === 0) return pending;
    if (!pending.some((p) => VOLATILE_NOTIFICATION_CATEGORIES.has(p.category))) {
      return pending;
    }

    const built = await this.builder.build(userId);
    if (!built) return pending; // sin contexto no arriesgamos: mejor mostrar que perder

    const out: PendingEvent[] = [];
    for (const ev of pending) {
      const fresh = this.revalidator.revalidate(ev, built.ctx, built.dueHabitsById);
      if (!fresh) {
        await this.repo.supersedeEvent(userId, ev.id);
        continue;
      }
      out.push({
        ...ev,
        i18nKey: fresh.i18nKey,
        variant: fresh.i18nKey.split('.').pop() ?? ev.variant,
        params: fresh.params,
      });
    }
    return out;
  }

  async markOpened(userId: string, eventId: string): Promise<void> {
    await this.repo.markOpened(userId, eventId);
  }

  // El usuario descartó el toast con un swipe (sin abrirlo): que no vuelva a
  // aparecer en el próximo poll ni en el próximo arranque.
  async markDismissed(userId: string, eventId: string): Promise<void> {
    await this.repo.supersedeEvent(userId, eventId);
  }

  // ---- Web Push ----
  vapidPublicKey(): string {
    return this.push.getPublicKey();
  }
  async subscribe(userId: string, sub: WebPushSub): Promise<void> {
    await this.repo.saveSubscription(userId, sub);
  }
  async unsubscribe(endpoint: string): Promise<void> {
    await this.repo.deleteSubscription(endpoint);
  }

  // ---- Push nativo (Expo) ----
  async savePushToken(userId: string, token: string, platform: string): Promise<void> {
    await this.repo.savePushToken(userId, token, platform);
  }
  async deletePushToken(token: string): Promise<void> {
    await this.repo.deletePushToken(token);
  }

  // Dev: envía un push de prueba YA a las suscripciones del usuario. Devuelve
  // cuántas suscripciones tiene (para feedback).
  async sendTestPush(userId: string): Promise<number> {
    const subs = await this.repo.getSubscriptions(userId);
    const meta = await this.repo.getUserMeta(userId);
    await this.push.sendToUser(
      userId,
      { category: 'milestone', i18nKey: 'notifications.milestone.d7', params: {} },
      'default',
      meta?.locale ?? 'es',
    );
    return subs.length;
  }
}
