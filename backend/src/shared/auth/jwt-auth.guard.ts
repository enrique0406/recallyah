import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

// Identidad nativa: el backend emite un JWT propio (ver AuthService) que viaja
// en una cookie httpOnly `session`. Este guard lo lee de la cookie (o, como
// fallback, del header Authorization) y lo verifica con JWT_SECRET.
export interface AuthUser {
  userId: string;
  email: string;
}

interface JwtPayload {
  sub: string;
  email: string;
  tv?: number; // tokenVersion: debe coincidir con el del usuario (revocación)
}

type AuthRequest = Request & {
  user?: AuthUser;
  cookies?: Record<string, string>;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  // Cache en memoria del tokenVersion por usuario. Evita un SELECT a la DB en
  // CADA petición autenticada (a 100 req/s eso serían 100 queries/s solo para
  // "¿la sesión sigue viva?"). Con el cache, el camino feliz no toca la DB.
  private readonly tvCache = new Map<string, { tv: number; expires: number }>();
  private readonly ttlMs: number;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.ttlMs = Number(config.get<string>('AUTH_CACHE_TTL_MS') ?? 30000);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('Falta la sesión');

    let payload: JwtPayload;
    try {
      payload = this.jwt.verify<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }

    // Revocación: el tv del token debe coincidir con el del usuario en DB. Si el
    // usuario "cerró todas las sesiones" (tv incrementado), los tokens viejos caen.
    const tokenTv = payload.tv ?? 0;
    const now = Date.now();
    const cached = this.tvCache.get(payload.sub);

    // Camino feliz: cache fresco Y el token coincide → sesión válida, sin DB.
    if (cached && cached.expires > now && cached.tv === tokenTv) {
      req.user = { userId: payload.sub, email: payload.email };
      return true;
    }

    // Cache vencido o el token NO coincide (¿revocado? ¿o el cache quedó viejo
    // tras un re-login?). Solo aquí pagamos la DB, para confirmar la verdad.
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });
    if (!user) {
      this.tvCache.delete(payload.sub);
      throw new UnauthorizedException('Sesión revocada');
    }
    // Guardamos el valor REAL de la DB (haya o no coincidido con el token).
    this.tvCache.set(payload.sub, { tv: user.tokenVersion, expires: now + this.ttlMs });
    this.sweepIfLarge(now);

    if (user.tokenVersion !== tokenTv) {
      throw new UnauthorizedException('Sesión revocada');
    }

    req.user = { userId: payload.sub, email: payload.email };
    return true;
  }

  // Poda perezosa: si el cache crece mucho, tira las entradas vencidas. Evita que
  // usuarios que no vuelven dejen su entrada en memoria para siempre.
  private sweepIfLarge(now: number): void {
    if (this.tvCache.size < 10000) return;
    for (const [id, e] of this.tvCache) {
      if (e.expires <= now) this.tvCache.delete(id);
    }
  }

  private extractToken(req: AuthRequest): string | null {
    const cookie = req.cookies?.['session'];
    if (cookie) return cookie;
    const header = req.headers['authorization'] ?? '';
    return header.startsWith('Bearer ') ? header.slice(7) : null;
  }
}
