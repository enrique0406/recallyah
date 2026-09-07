import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { RevenueCatWebhookGuard } from './revenuecat-webhook.guard';

const SECRET = 'super-secreto-largo-de-32-bytes-abcdef';

function ctxCon(authHeader?: string): ExecutionContext {
  const req = { headers: authHeader === undefined ? {} : { authorization: authHeader } };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function guard(expected: string | undefined): RevenueCatWebhookGuard {
  const config = { get: jest.fn().mockReturnValue(expected) };
  return new RevenueCatWebhookGuard(config as never);
}

describe('RevenueCatWebhookGuard', () => {
  it('deja pasar cuando el header Authorization coincide EXACTO', () => {
    expect(guard(SECRET).canActivate(ctxCon(SECRET))).toBe(true);
  });

  it('401 si el header no coincide', () => {
    expect(() => guard(SECRET).canActivate(ctxCon('otra-cosa'))).toThrow(UnauthorizedException);
  });

  it('401 si el header tiene otra longitud (no revienta el timingSafeEqual)', () => {
    expect(() => guard(SECRET).canActivate(ctxCon('corto'))).toThrow(UnauthorizedException);
  });

  it('401 si falta el header Authorization', () => {
    expect(() => guard(SECRET).canActivate(ctxCon())).toThrow(UnauthorizedException);
  });

  it('falla CERRADO: sin REVENUECAT_WEBHOOK_AUTH_HEADER, rechaza aunque el header venga', () => {
    expect(() => guard(undefined).canActivate(ctxCon(SECRET))).toThrow(UnauthorizedException);
    expect(() => guard('').canActivate(ctxCon(''))).toThrow(UnauthorizedException);
  });
});
