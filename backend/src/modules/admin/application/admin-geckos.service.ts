import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Currency, GeckoType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { GECKO_TYPES, geckoSku } from '../../../core/domain/geckos-catalog';
import { AdminUserLookupService } from './admin-user-lookup.service';

export interface GeckoStatus {
  type: GeckoType;
  owned: boolean;
  source: 'purchase' | 'manual' | 'chest' | null;
  paidAmount: number | null;
  paidIn: Currency | null;
  createdAt: Date | null;
}

// P2002 = violación de restricción única en Prisma (mismo criterio que
// prisma-geckos.repository.ts).
function esClaveRepetida(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

// Otorga/revoca geckos A MANO para testing del backoffice, sin pasar por
// streak ni gastar coins. Calca AdminBillingService: reusa el UserItem
// genérico de la tienda (mismo molde que PrismaGeckosRepository.buy) en vez
// de una tabla nueva, y distingue 'manual' de 'purchase' con el mismo
// criterio que Subscription.source distingue un Pro regalado de uno real.
@Injectable()
export class AdminGeckosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookup: AdminUserLookupService,
  ) {}

  // Acepta id o email (búsqueda del backoffice), igual que
  // getSubscriptionStatus. grant/revokeGecko, en cambio, exigen el id ya
  // resuelto — mismo criterio que grantPro/revokePro.
  async listGeckos(idOrEmail: string): Promise<GeckoStatus[]> {
    const user = await this.lookup.findByIdOrEmail(idOrEmail);
    return this.listGeckosByUserId(user.id);
  }

  private async listGeckosByUserId(userId: string): Promise<GeckoStatus[]> {
    const filas = await this.prisma.userItem.findMany({
      where: { userId, sku: { in: GECKO_TYPES.map((t) => geckoSku(t)) } },
    });
    const porSku = new Map(filas.map((f) => [f.sku, f]));

    return GECKO_TYPES.map((type) => {
      const fila = porSku.get(geckoSku(type));
      if (!fila) {
        return { type, owned: false, source: null, paidAmount: null, paidIn: null, createdAt: null };
      }
      return {
        type,
        owned: true,
        source: fila.source,
        paidAmount: fila.paidAmount,
        paidIn: fila.paidIn,
        createdAt: fila.createdAt,
      };
    });
  }

  async grantGecko(
    userId: string,
    adminId: string,
    type: GeckoType,
    reason: string,
  ): Promise<GeckoStatus[]> {
    if (!GECKO_TYPES.includes(type)) {
      throw new BadRequestException({ code: 'unknown-gecko', message: 'Ese personaje no existe.' });
    }
    await this.findUserOrThrow(userId);

    try {
      await this.prisma.$transaction([
        this.prisma.userItem.create({
          data: {
            userId,
            sku: geckoSku(type),
            paidAmount: 0,
            paidIn: Currency.geckcoin,
            source: 'manual',
          },
        }),
        this.prisma.auditLog.create({
          data: {
            adminId,
            action: 'gecko.grant',
            targetUserId: userId,
            metadata: { type, reason } as Prisma.InputJsonValue,
          },
        }),
      ]);
    } catch (e) {
      if (esClaveRepetida(e)) {
        throw new ConflictException({
          code: 'already-owned',
          message: 'Ya tiene ese personaje (comprado u otorgado antes).',
        });
      }
      throw e;
    }

    return this.listGeckosByUserId(userId);
  }

  async revokeGecko(
    userId: string,
    adminId: string,
    type: GeckoType,
    reason?: string,
  ): Promise<GeckoStatus[]> {
    await this.findUserOrThrow(userId);

    const sku = geckoSku(type);
    const fila = await this.prisma.userItem.findUnique({ where: { userId_sku: { userId, sku } } });
    if (!fila) {
      throw new NotFoundException('Este usuario no tiene ese personaje para revocar');
    }
    // Barrera explícita: nunca revocar uno comprado con monedas ni uno ganado
    // por progreso (esos ni siquiera tienen fila acá, ver comentario en
    // geckos-catalog.ts) — solo lo que este mismo endpoint otorgó.
    if (fila.source !== 'manual') {
      throw new ForbiddenException(
        'Ese personaje se compró con monedas; no se puede revocar desde el backoffice',
      );
    }

    await this.prisma.$transaction([
      this.prisma.userItem.delete({ where: { userId_sku: { userId, sku } } }),
      this.prisma.auditLog.create({
        data: {
          adminId,
          action: 'gecko.revoke',
          targetUserId: userId,
          metadata: { type, reason: reason ?? null } as Prisma.InputJsonValue,
        },
      }),
    ]);

    return this.listGeckosByUserId(userId);
  }

  private async findUserOrThrow(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
  }
}
