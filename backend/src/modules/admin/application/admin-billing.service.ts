import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import {
  grantsPro,
  type StoreSubscription,
} from '../../billing/domain/subscription.types';
import { AdminUserLookupService } from './admin-user-lookup.service';

export interface SubscriptionSummary {
  id: string;
  source: string;
  platform: string;
  status: string;
  expiresAt: Date | null;
  autoRenewing: boolean;
  updatedAt: Date;
}

export interface UserSubscriptionStatus {
  userId: string;
  email: string;
  isPro: boolean;
  proSource: string | null;
  subscriptions: SubscriptionSummary[];
}

// Único Pro manual por usuario: regalar de nuevo actualiza la misma fila en vez
// de acumular una por cada "otra vez de regalo". Namespaced con 'manual:' para
// que nunca choque con un transactionId real de Apple/Google.
function manualTransactionId(userId: string): string {
  return `manual:${userId}`;
}

@Injectable()
export class AdminBillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookup: AdminUserLookupService,
  ) {}

  // Acá sí se acepta email O id (búsqueda del backoffice): es de solo lectura.
  // grantPro/revokePro, en cambio, exigen el id ya resuelto — no vale la pena
  // relajar la validación de un endpoint que mueve el plan de alguien.
  async getSubscriptionStatus(idOrEmail: string): Promise<UserSubscriptionStatus> {
    const user = await this.lookup.findByIdOrEmail(idOrEmail);
    const subscriptions = await this.prisma.subscription.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      userId: user.id,
      email: user.email,
      isPro: user.isPro,
      proSource: user.proSource,
      subscriptions: subscriptions.map((s) => ({
        id: s.id,
        source: s.source,
        platform: s.platform,
        status: s.status,
        expiresAt: s.expiresAt,
        autoRenewing: s.autoRenewing,
        updatedAt: s.updatedAt,
      })),
    };
  }

  async grantPro(
    userId: string,
    adminId: string,
    durationDays: number,
    reason: string,
  ): Promise<UserSubscriptionStatus> {
    await this.findUserOrThrow(userId);

    const transactionId = manualTransactionId(userId);
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction([
      this.prisma.subscription.upsert({
        where: { transactionId },
        create: {
          userId,
          platform: 'manual',
          source: 'manual',
          productId: 'admin_grant',
          transactionId,
          purchaseToken: transactionId,
          status: 'active',
          expiresAt,
          autoRenewing: false,
        },
        update: {
          status: 'active',
          expiresAt,
          autoRenewing: false,
        },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { isPro: true, proSource: 'grant' },
      }),
      this.prisma.auditLog.create({
        data: {
          adminId,
          action: 'pro.grant',
          targetUserId: userId,
          metadata: { durationDays, reason, expiresAt } as Prisma.InputJsonValue,
        },
      }),
    ]);

    return this.getSubscriptionStatus(userId);
  }

  async revokePro(
    userId: string,
    adminId: string,
    reason?: string,
  ): Promise<UserSubscriptionStatus> {
    await this.findUserOrThrow(userId);

    const transactionId = manualTransactionId(userId);
    const manual = await this.prisma.subscription.findUnique({ where: { transactionId } });
    if (!manual) {
      throw new NotFoundException('Este usuario no tiene un Pro manual para revocar');
    }
    // No debería poder pasar (la clave `manual:<userId>` es nuestra), pero es la
    // barrera explícita que evita que este endpoint toque, aunque sea por un bug
    // futuro, una suscripción real de Apple/Google.
    if (manual.source !== 'manual') {
      throw new ForbiddenException(
        'Esa suscripción viene de la tienda (apple/google); no se puede revocar desde el backoffice',
      );
    }

    // Puede haber, además del regalo, una suscripción real vigente (alguien a
    // quien se le regaló Pro y después también lo compró). Revocar el regalo no
    // debe apagarle el Pro que sí pagó.
    const otras = await this.prisma.subscription.findMany({
      where: { userId, NOT: { transactionId } },
    });
    const otraVigente = otras.some((s) =>
      grantsPro(s.status as StoreSubscription['status'], s.expiresAt),
    );

    await this.prisma.$transaction([
      this.prisma.subscription.update({
        where: { transactionId },
        data: { status: 'expired', expiresAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isPro: otraVigente,
          proSource: otraVigente ? 'purchase' : null,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          adminId,
          action: 'pro.revoke',
          targetUserId: userId,
          metadata: { reason: reason ?? null } as Prisma.InputJsonValue,
        },
      }),
    ]);

    return this.getSubscriptionStatus(userId);
  }

  private async findUserOrThrow(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, isPro: true, proSource: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }
}
