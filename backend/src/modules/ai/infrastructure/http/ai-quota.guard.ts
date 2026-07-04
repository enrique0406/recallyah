import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';

// Cap DIARIO de llamadas a la IA POR USUARIO (no por IP). El @Throttle del
// controller frena ráfagas (20/min); esto frena el goteo caro durante todo el
// día: un usuario con sesión válida no puede quemarte la cuota de OpenAI.
//
// Contador en memoria del proceso: se resetea al reiniciar y NO se comparte
// entre instancias. Suficiente para la beta (una instancia). Si algún día hay
// varias instancias, mover el contador a la DB (patrón NotificationState).
@Injectable()
export class AiQuotaGuard implements CanActivate {
  private readonly counters = new Map<string, { day: string; count: number }>();
  private readonly limit: number;

  constructor(config: ConfigService) {
    this.limit = Number(config.get<string>('AI_DAILY_LIMIT') ?? 100);
  }

  canActivate(ctx: ExecutionContext): boolean {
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
    if (entry.count >= this.limit) {
      throw new HttpException(
        'Llegaste al límite de asistente por hoy. Probá de nuevo mañana.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    entry.count += 1;
    return true;
  }
}
