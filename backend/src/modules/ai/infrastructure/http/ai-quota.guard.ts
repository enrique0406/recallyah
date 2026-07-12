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

// Cap DIARIO de llamadas a la IA POR USUARIO (no por IP). El @Throttle del
// controller frena ráfagas (20/min); esto frena el goteo caro durante todo el
// día: un usuario con sesión válida no puede quemarte la cuota de OpenAI.
//
// El cap depende del PLAN: es el beneficio más tangible de Pro. El de Pro no es
// "infinito" a propósito — un techo alto igual te protege de una cuenta robada.
export const FREE_AI_DAILY = 3;
export const PRO_AI_DAILY = 100; // override con AI_DAILY_LIMIT
//
// Contador en memoria del proceso: se resetea al reiniciar y NO se comparte
// entre instancias. Suficiente para la beta (una instancia). Si algún día hay
// varias instancias, mover el contador a la DB (patrón NotificationState).
@Injectable()
export class AiQuotaGuard implements CanActivate {
  private readonly counters = new Map<string, { day: string; count: number }>();
  private readonly proLimit: number;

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
    const entry = this.counters.get(userId);
    if (!entry || entry.day !== day) {
      this.counters.set(userId, { day, count: 1 });
      return true;
    }

    // Solo consultamos el plan cuando el usuario YA gastó el cupo del free: así
    // el caso normal (primeros pedidos del día) no paga un round-trip a la DB.
    if (entry.count >= FREE_AI_DAILY) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isPro: true },
      });
      const limit = user?.isPro ? this.proLimit : FREE_AI_DAILY;
      if (entry.count >= limit) {
        throw new HttpException(
          user?.isPro
            ? 'Llegaste al límite de asistente por hoy. Probá de nuevo mañana.'
            : `El plan gratis permite ${FREE_AI_DAILY} pedidos a la IA por día. Pasá a Pro para ${this.proLimit} diarios.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    entry.count += 1;
    return true;
  }
}
