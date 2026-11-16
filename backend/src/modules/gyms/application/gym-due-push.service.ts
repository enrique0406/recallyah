import { gymDuesEnabled } from '../domain/gym-features';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { esInstanciaDeCron } from '../../../core/domain/cluster';
import { localNow } from '../../../core/domain/tz';
import { daysBetween } from '../domain/membership';
import { GymPushService } from './gym-push.service';

// Aviso al SOCIO (no al dueño) de que se le acerca o venció la mensualidad.
// Usa el mismo umbral que "Avisos de vencimiento" del panel (gym.reminderDays).
// Se manda una sola vez por ciclo: dueReminderFor guarda el dueDate para el que
// ya se avisó, y se vuelve a habilitar solo cuando el socio paga y su dueDate
// cambia (ver GymMembersService.markPaid).
@Injectable()
export class GymDuePushService {
  private readonly logger = new Logger(GymDuePushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: GymPushService,
  ) {}

  // 14:00 UTC ≈ 8am en Costa Rica/México: hora razonable para un aviso, no de madrugada.
  @Cron('0 14 * * *')
  async avisar(): Promise<void> {
    if (!esInstanciaDeCron()) return;
    try {
      const n = await this.run();
      if (n > 0) this.logger.log(`Avisos de vencimiento de mensualidad: ${n} enviados`);
    } catch (e) {
      this.logger.error(`Aviso de vencimiento de mensualidad falló: ${String(e)}`);
    }
  }

  async run(): Promise<number> {
    if (!gymDuesEnabled()) return 0; // mensualidad desactivada: no hay avisos de vencimiento
    const gyms = await this.prisma.gym.findMany({
      where: { disabledAt: null },
      select: { id: true, name: true, timezone: true, reminderDays: true },
    });
    let sent = 0;
    for (const g of gyms) {
      const today = localNow(g.timezone).day;
      const members = await this.prisma.gymMember.findMany({
        where: { gymId: g.id, deletedAt: null, OR: [{ leaveDate: null }, { leaveDate: { gte: today } }] },
        select: { id: true, email: true, dueDate: true, dueReminderFor: true },
      });
      for (const m of members) {
        if (m.dueReminderFor === m.dueDate) continue; // ya avisado este ciclo
        const left = daysBetween(today, m.dueDate);
        if (left > g.reminderDays) continue; // todavía no entra en la ventana de aviso
        const user = await this.prisma.user.findUnique({ where: { email: m.email }, select: { id: true } });
        if (user) {
          const body =
            left > 0
              ? `Su mensualidad en ${g.name} vence en ${left} día${left === 1 ? '' : 's'}.`
              : left === 0
                ? `Su mensualidad en ${g.name} vence hoy.`
                : `Su mensualidad en ${g.name} está vencida.`;
          sent += await this.push.sendToUsers([user.id], { title: g.name, body, data: { type: 'gym-due', gymId: g.id } });
        }
        // Se marca igual sin cuenta o sin push: no tiene sentido reintentar cada día.
        await this.prisma.gymMember.update({ where: { id: m.id }, data: { dueReminderFor: m.dueDate } });
      }
    }
    return sent;
  }
}
