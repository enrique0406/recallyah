import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

// Respuesta del endpoint siteverify de Cloudflare Turnstile.
interface SiteVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
}

// Techo de la verificación contra Cloudflare. Corto a propósito: siteverify es
// una llamada de ~100ms, y este guard está en el camino crítico del registro.
const SITEVERIFY_TIMEOUT_MS = 5_000;

// Verifica el token de Cloudflare Turnstile (CAPTCHA invisible) en endpoints
// públicos abusables (registro, olvido de contraseña, waitlist): frena bots que
// crean cuentas en masa o disparan correos para quemar la cuota/reputación.
//
// INERTE por defecto: solo actúa con TURNSTILE_ENABLED=true (día del deploy, con
// TURNSTILE_SECRET puesto). Mientras esté apagado, deja pasar todo — así el
// desarrollo local y el estado pre-deploy no requieren keys.
//
// El token llega en el header `cf-turnstile-response` (no en el body), para no
// tocar los DTOs ni el ValidationPipe estricto (forbidNonWhitelisted).
@Injectable()
export class TurnstileGuard implements CanActivate {
  private readonly logger = new Logger('Turnstile');
  private readonly enabled: boolean;
  private readonly secret: string;

  constructor(config: ConfigService) {
    this.enabled = config.get<string>('TURNSTILE_ENABLED') === 'true';
    this.secret = config.get<string>('TURNSTILE_SECRET') ?? '';
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (!this.enabled) return true; // apagado → no-op

    if (!this.secret) {
      // Configuración incompleta: fallamos cerrado (no dejamos pasar sin verificar).
      this.logger.error('TURNSTILE_ENABLED=true pero falta TURNSTILE_SECRET');
      throw new ForbiddenException('La verificación anti-bot no está configurada.');
    }

    const req = ctx.switchToHttp().getRequest<Request>();
    const token = this.headerValue(req, 'cf-turnstile-response');
    if (!token) {
      throw new ForbiddenException('Falta la verificación anti-bot. Recargá e intentá de nuevo.');
    }

    // IP real del cliente (detrás de Cloudflare) para que siteverify la contraste.
    const ip = this.headerValue(req, 'cf-connecting-ip') || req.ip;

    let ok = false;
    try {
      const form = new URLSearchParams({ secret: this.secret, response: token });
      if (ip) form.set('remoteip', ip);
      const res = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form,
          // Sin timeout, un hipo de Cloudflare cuelga el registro entero: este
          // guard falla CERRADO, así que la petición se queda esperando y encima
          // termina rechazando. Cortamos rápido (siteverify responde en ~100ms):
          // el usuario reintenta en vez de mirar una pantalla congelada.
          signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
        },
      );
      const data = (await res.json()) as SiteVerifyResponse;
      ok = data.success === true;
      if (!ok) this.logger.warn(`siteverify rechazó: ${(data['error-codes'] ?? []).join(',')}`);
    } catch (e) {
      // Si Cloudflare no responde, fallamos cerrado: mejor pedir reintento que
      // dejar pasar sin verificar.
      this.logger.warn(`siteverify no respondió: ${(e as Error).message}`);
      ok = false;
    }

    if (!ok) {
      throw new ForbiddenException('No pudimos verificar que sos humano. Recargá e intentá de nuevo.');
    }
    return true;
  }

  private headerValue(req: Request, name: string): string {
    const v = req.headers[name];
    return (Array.isArray(v) ? v[0] : v) ?? '';
  }
}
