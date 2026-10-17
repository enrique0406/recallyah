import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';

// Cap de llamadas a la IA POR USUARIO (no por IP). El @Throttle del controller
// frena ráfagas (20/min); esto frena el goteo caro: un usuario con sesión válida
// no puede quemarte la cuota de OpenAI.
//
// El cap depende del PLAN: es el beneficio más tangible de Pro. El plan gratis
// tiene 5 pedidos POR MES (Oscar, 17 oct 2026; antes eran 3 por día). El de Pro es
// DIARIO y no es "infinito" a propósito: un techo alto igual te protege de una
// cuenta robada.
export const FREE_AI_MONTHLY = 5;

const QUOTA_MSG: Record<string, { pro: string; free: (n: number, pro: number) => string }> = {
  es: {
    pro: 'Llegó al límite del asistente por hoy. Pruebe de nuevo mañana.',
    free: (n, p) => `El plan gratis permite ${n} pedidos a la IA por mes. Pase a Pro para tener ${p} diarios.`,
  },
  en: {
    pro: "You've reached today's assistant limit. Please try again tomorrow.",
    free: (n, p) => `The free plan allows ${n} AI requests per month. Upgrade to Pro for ${p} a day.`,
  },
  fr: {
    pro: "Vous avez atteint la limite de l'assistant pour aujourd'hui. Réessayez demain.",
    free: (n, p) => `Le plan gratuit permet ${n} demandes à l'IA par mois. Passez à Pro pour en avoir ${p} par jour.`,
  },
  de: {
    pro: 'Sie haben das heutige Limit des Assistenten erreicht. Bitte versuchen Sie es morgen erneut.',
    free: (n, p) => `Der Gratis-Plan erlaubt ${n} KI-Anfragen pro Monat. Mit Pro haben Sie ${p} pro Tag.`,
  },
  'pt-BR': {
    pro: 'Você atingiu o limite do assistente por hoje. Tente novamente amanhã.',
    free: (n, p) => `O plano grátis permite ${n} pedidos à IA por mês. Passe para o Pro para ter ${p} por dia.`,
  },
};
export const PRO_AI_DAILY = 100; // override con AI_DAILY_LIMIT
//
// Contador en memoria del proceso: se resetea al reiniciar y NO se comparte
// entre instancias.
//
// ⚠️ DOS LIMITACIONES CONOCIDAS, a propósito (ver Bloque C del plan):
//  1. Un restart REGALA cuota: el contador vuelve a cero. Aguanta la beta; con
//     plata real de por medio, esto va a Redis o a la DB (patrón NotificationState).
//     Con el cupo gratis MENSUAL esto pesa más: un restart le devuelve los 5 al mes.
//  2. Con más de una instancia, cada una lleva SU contador → el límite real se
//     multiplica por la cantidad de procesos. Por eso PM2 corre con `instances: 1`
//     (ver ecosystem.config.js). Antes de escalar, mover esto fuera del proceso.
@Injectable()
export class AiQuotaGuard implements CanActivate {
  private readonly counters = new Map<string, { day: string; month: string; dayCount: number; monthCount: number }>();
  private readonly proLimit: number;
  // Última purga: el Map crecía para siempre (una entrada por usuario que alguna
  // vez pidió algo, viva o no). Con miles de usuarios eso es una fuga de memoria
  // lenta pero segura, y PM2 termina reiniciando el proceso por `max_memory_restart`.
  private lastSweep = '';

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.proLimit = Number(config.get<string>('AI_DAILY_LIMIT') ?? PRO_AI_DAILY);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const userId = req.user?.userId;
    // El JwtAuthGuard corre antes; si no hay usuario, dejamos que la cadena de
    // guards decida (aquí no es nuestro trabajo autenticar).
    if (!userId) return true;

    const day = new Date().toISOString().slice(0, 10); // "YYYY-MM-DD" (UTC)
    const month = day.slice(0, 7); // "YYYY-MM"
    this.sweep(day);

    let entry = this.counters.get(userId);
    if (!entry) {
      entry = { day, month, dayCount: 0, monthCount: 0 };
      this.counters.set(userId, entry);
    }
    if (entry.day !== day) {
      entry.day = day;
      entry.dayCount = 0;
    }
    if (entry.month !== month) {
      entry.month = month;
      entry.monthCount = 0;
    }

    // Solo consultamos el plan cuando el usuario YA gastó el cupo mensual del
    // free: así el caso normal (primeros pedidos del mes) no paga un round-trip a
    // la DB. Un Pro además tiene su tope diario.
    if (entry.monthCount >= FREE_AI_MONTHLY) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isPro: true },
      });
      const lang = (req.body as { language?: string } | undefined)?.language ?? 'es';
      const m = QUOTA_MSG[lang] ?? QUOTA_MSG.es;
      if (!user?.isPro) {
        throw new HttpException(m.free(FREE_AI_MONTHLY, this.proLimit), HttpStatus.TOO_MANY_REQUESTS);
      }
      if (entry.dayCount >= this.proLimit) {
        throw new HttpException(m.pro, HttpStatus.TOO_MANY_REQUESTS);
      }
    }

    entry.dayCount += 1;
    entry.monthCount += 1;
    return true;
  }

  // Purga las entradas de meses anteriores, una vez por día. Barato: recorre el Map
  // solo cuando cambia el día, no en cada request. Sin esto, el Map guarda una
  // entrada por cada usuario que alguna vez pidió algo, para siempre.
  private sweep(day: string): void {
    if (this.lastSweep === day) return;
    this.lastSweep = day;
    const month = day.slice(0, 7);
    for (const [userId, entry] of this.counters) {
      if (entry.month !== month) this.counters.delete(userId);
    }
  }
}
