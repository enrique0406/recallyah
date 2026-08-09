import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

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
}

type AuthRequest = Request & {
  user?: AuthUser;
  cookies?: Record<string, string>;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('La sesión expiró. Iniciá sesión de nuevo.');

    try {
      const payload = this.jwt.verify<JwtPayload>(token);
      req.user = { userId: payload.sub, email: payload.email };
      return true;
    } catch {
      throw new UnauthorizedException('La sesión expiró. Iniciá sesión de nuevo.');
    }
  }

  private extractToken(req: AuthRequest): string | null {
    const cookie = req.cookies?.['session'];
    if (cookie) return cookie;
    const header = req.headers['authorization'] ?? '';
    return header.startsWith('Bearer ') ? header.slice(7) : null;
  }
}
