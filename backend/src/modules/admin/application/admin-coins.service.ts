import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import {
  COINS_REPOSITORY,
  type CoinBalances,
  type CoinsRepository,
} from '../../coins/domain/coins.repository.port';

// Ajusta el saldo de un usuario A MANO (recargar para testing, o descontar
// para probar el camino de "sin saldo"). Pasa SIEMPRE por
// CoinsRepository.credit — es el único camino de escritura de coin_balances
// (ver el comentario en coins.repository.port.ts); este servicio no toca esas
// tablas directo, solo agrega el AuditLog al lado.
@Injectable()
export class AdminCoinsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository,
  ) {}

  async adjustCoins(
    userId: string,
    adminId: string,
    currency: Currency,
    delta: number,
    reason: string,
  ): Promise<CoinBalances> {
    await this.findUserOrThrow(userId);

    // Un descuento nunca puede dejar el saldo en negativo: el resto de la app
    // (chequeos de "te alcanza", la barra de monedas) asume amount >= 0.
    if (delta < 0) {
      const actuales = await this.coins.balances(userId);
      if (actuales[currency] + delta < 0) {
        throw new ConflictException(
          `Esa cuenta tiene ${actuales[currency]} ${currency}; no se puede descontar más que eso.`,
        );
      }
    }

    // Cada ajuste es un movimiento nuevo e intencional del admin, no un
    // reintento — la clave solo necesita ser única, no derivarse de nada.
    const idempotencyKey = `admin:${randomUUID()}`;
    const { balances } = await this.coins.credit({
      userId,
      currency,
      delta,
      reason: 'admin_adjust',
      idempotencyKey,
      meta: { adminId, reason },
    });

    await this.prisma.auditLog.create({
      data: {
        adminId,
        action: 'coins.adjust',
        targetUserId: userId,
        metadata: { currency, delta, reason } as Prisma.InputJsonValue,
      },
    });

    return balances;
  }

  private async findUserOrThrow(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
  }
}
