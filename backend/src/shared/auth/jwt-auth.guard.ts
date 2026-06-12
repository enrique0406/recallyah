import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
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
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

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
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });
    if (!user || user.tokenVersion !== (payload.tv ?? 0)) {
      throw new UnauthorizedException('Sesión revocada');
    }

    req.user = { userId: payload.sub, email: payload.email };
    return true;
  }

  private extractToken(req: AuthRequest): string | null {
    const cookie = req.cookies?.['session'];
    if (cookie) return cookie;
    const header = req.headers['authorization'] ?? '';
    return header.startsWith('Bearer ') ? header.slice(7) : null;
  }
}
