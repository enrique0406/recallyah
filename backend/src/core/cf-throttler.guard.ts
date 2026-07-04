import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

// ThrottlerGuard que sabe de Cloudflare. El rate limit necesita la IP REAL del
// usuario para contar bien; detrás de Cloudflare esa IP viaja en el header
// `CF-Connecting-IP`.
//
// Se activa SOLO con TRUST_CF_HEADER=true (día del deploy, cuando el API ya esté
// detrás de Cloudflare). Mientras esté en false/ausente, usa la IP normal
// (req.ip, que con `trust proxy` ya respeta X-Forwarded-For). Importante NO
// confiar en el header si NO estás detrás de Cloudflare: cualquiera podría
// mandarlo y falsear su IP para saltarse el rate limit.
@Injectable()
export class CfThrottlerGuard extends ThrottlerGuard {
  private readonly trustCf = process.env.TRUST_CF_HEADER === 'true';

  protected getTracker(req: Record<string, any>): Promise<string> {
    if (this.trustCf) {
      const cf = req.headers?.['cf-connecting-ip'] as string | string[] | undefined;
      const ip = Array.isArray(cf) ? cf[0] : cf;
      if (ip) return Promise.resolve(ip);
    }
    return Promise.resolve(req.ip as string);
  }
}
