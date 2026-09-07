import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

// Autenticación del webhook de RevenueCat.
//
// RevenueCat NO firma el payload: la única prueba de autenticidad es un valor
// compartido que se configura en RevenueCat → Project → Webhooks → "Authorization
// header value" y que llega en el header `Authorization` de cada request. Este
// guard exige que sea EXACTAMENTE `REVENUECAT_WEBHOOK_AUTH_HEADER`.
//
//  · Comparación en tiempo constante (no filtra la longitud del secreto por timing).
//  · Falla CERRADO: sin la env var, rechaza todo (401).
//  · El valor NUNCA se loguea.
@Injectable()
export class RevenueCatWebhookGuard implements CanActivate {
  private readonly log = new Logger('RevenueCatWebhook');
  private readonly expected: string;

  constructor(config: ConfigService) {
    this.expected = (config.get<string>('REVENUECAT_WEBHOOK_AUTH_HEADER') ?? '').trim();
  }

  canActivate(ctx: ExecutionContext): boolean {
    if (!this.expected) {
      this.log.error('REVENUECAT_WEBHOOK_AUTH_HEADER no configurada — webhook rechazado');
      throw new UnauthorizedException('Webhook no configurado');
    }
    const req = ctx.switchToHttp().getRequest<Request>();
    const raw = req.headers['authorization'];
    const got = (Array.isArray(raw) ? raw[0] : raw) ?? '';
    if (!secureEquals(got, this.expected)) {
      throw new UnauthorizedException('Authorization inválida');
    }
    return true;
  }
}

/** Igualdad de strings en tiempo ~constante. */
function secureEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // timingSafeEqual exige buffers de igual longitud: comparamos A contra A para
    // gastar un tiempo comparable y devolvemos false.
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}
