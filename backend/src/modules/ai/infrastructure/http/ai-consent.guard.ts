import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';

// Apple 5.1.2(i): mandar el texto/voz del usuario a un proveedor externo de IA
// exige consentimiento explícito y revocable. La validación NO puede vivir solo
// en el cliente — un móvil viejo o un curioso con el token igual llegarían acá.
// Sin `aiConsent`, la llamada muere antes de tocar OpenAI.
@Injectable()
export class AiConsentGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const userId = req.user?.userId;
    // El JwtAuthGuard corre antes; si no hay usuario, no es nuestro trabajo autenticar.
    if (!userId) return true;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { aiConsent: true },
    });
    if (!user?.aiConsent) {
      throw new ForbiddenException(
        'El asistente de IA está desactivado. Activalo en Ajustes cuando querás.',
      );
    }
    return true;
  }
}
