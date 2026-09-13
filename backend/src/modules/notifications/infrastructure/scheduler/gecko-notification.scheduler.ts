import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationsService } from '../../application/notifications.service';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
  type NotifUserMetaWithId,
} from '../../domain/notification.repository.port';
import { localNow, slotForHour, isQuietHour, type Slot } from '../../domain/tz';
import { esInstanciaDeCron } from '../../../../core/domain/cluster';

// Cuántos usuarios se procesan a la vez. Cada uno son ~7 queries y 2 llamadas HTTP
// de push, así que esto es el techo de presión simultánea sobre MySQL y sobre los
// servicios de push. Modesto a propósito: el cron comparte proceso con el tráfico
// de la app (instances: 1), y agotar el pool de conexiones para mandar
// notificaciones haría que la app se sienta caída para quien la está usando.
const CONCURRENCY = 8;

// Barre usuarios cada hora y procesa solo a aquellos cuya hora LOCAL cae en un slot
// (mañana / tarde / semanal), entregando el push.
//
// Es el punto más caro del backend, y tenía dos problemas:
//
//  1. N+1: pedía los ids y después la metadata de a UNO. Con 5.000 usuarios eran
//     5.001 queries por hora, la mayoría solo para descubrir que el usuario ni
//     siquiera estaba en franja. Ahora la metadata viene en una sola query y el
//     descarte por zona horaria se hace EN MEMORIA.
//
//  2. Serie: procesaba de a uno. Y como el timezone por defecto es Costa Rica,
//     casi todos caen en la MISMA ejecución → a las 8:00 el proceso que atiende el
//     tráfico se ponía a hacer miles de queries y cientos de HTTP de push, uno
//     detrás de otro. Ahora van con concurrencia acotada.
//
// A mediano plazo esto pertenece a un worker aparte: hoy el cron obliga a
// `instances: 1` en PM2 (con dos instancias, cada usuario recibiría el push dos
// veces), y eso es justamente lo que impide escalar horizontalmente.
@Injectable()
export class GeckoNotificationScheduler {
  private readonly logger = new Logger(GeckoNotificationScheduler.name);

  constructor(
    private readonly service: NotificationsService,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async processHourlyBatch(): Promise<void> {
    // Con varias instancias de PM2, cada proceso correría este cron y el usuario
    // recibiría el mismo push una vez por instancia. Solo la instancia 0 barre.
    if (!esInstanciaDeCron()) return;

    let users: NotifUserMetaWithId[];
    try {
      users = await this.repo.allUserMeta(); // 1 query, ya no 1 + N
    } catch (e) {
      // Sin esto, un MySQL a medias tumba TODO el barrido (y el log no dice por qué).
      this.logger.error(`Gecko batch: no pude leer usuarios: ${String(e)}`);
      return;
    }

    // Quién está en franja se decide con la zona horaria que ya tenemos en mano:
    // no hace falta volver a la base para descartar a nadie.
    const due: { userId: string; slot: Slot }[] = [];
    for (const u of users) {
      const now = localNow(u.timezone);
      if (isQuietHour(now.hour)) continue;
      const slot = slotForHour(now);
      if (!slot) continue;
      due.push({ userId: u.userId, slot });
    }

    if (due.length === 0) {
      this.logger.log(`Gecko batch: nadie en franja (${users.length} usuario(s))`);
      return;
    }

    let produced = 0;
    await this.runPooled(due, async ({ userId, slot }) => {
      try {
        const eventId = await this.service.runSlotForUser(userId, slot, true); // true = entrega push
        if (eventId) produced++;
      } catch (e) {
        // Un usuario que falla no puede tumbar el barrido de los demás.
        this.logger.warn(`batch falló para ${userId}: ${String(e)}`);
      }
    });

    this.logger.log(
      `Gecko batch: ${produced} notificación(es) en ${due.length} usuario(s) en franja ` +
        `(de ${users.length} totales)`,
    );
  }

  // Pool de workers de tamaño fijo: CONCURRENCY corredores que van tomando el
  // siguiente pendiente hasta vaciar la cola. Es lo que daría p-limit, sin sumar la
  // dependencia (y sus versiones actuales son solo-ESM, que en un build CommonJS de
  // Nest es fricción regalada).
  //
  // Ojo con la alternativa fácil —trocear en grupos de N y hacer Promise.all de
  // cada grupo—: ahí cada grupo espera a su elemento más lento antes de arrancar el
  // siguiente. El pool no tiene esa barrera: apenas un worker termina, agarra otro.
  private async runPooled<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
    let next = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
      // `next++` es seguro sin lock: Node es monohilo y no hay await entre leer e
      // incrementar, así que dos workers nunca se llevan el mismo item.
      while (next < items.length) {
        await work(items[next++]);
      }
    });
    await Promise.all(workers);
  }
}
