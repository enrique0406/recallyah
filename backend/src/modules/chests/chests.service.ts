import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomInt, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { PrismaCoinsRepository, Currency } from '../coins/infrastructure/persistence/prisma-coins.repository';
import { XP_START_DAY, maxRewardDay } from '../../core/domain/pet-points';
import { localNow } from '../../core/domain/tz';
import {
  CHEST_FONDOS,
  FONDO_FALLBACK_GECKCOIN,
  ROUTINES_PER_CHEST,
  chestsUntilMorado,
  isMoradoChest,
  pickPrize,
  tableTotal,
  type ChestKind,
  type Prize,
} from '../../core/domain/chests';

/** Clave de los cofres por anuncio de un día local: `anuncio:<día>:<watchId>`. */
const adPrefix = (day: string) => `anuncio:${day}:`;

// Cofres: se otorgan (por rutinas, desafíos, liga, anuncio) y se abren. El premio
// lo sortea el servidor con crypto.randomInt — el teléfono solo anima la ruleta
// hasta el premio que le devolvemos.
@Injectable()
export class ChestsService {
  private readonly coins: PrismaCoinsRepository;
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.coins = new PrismaCoinsRepository(prisma);
  }

  /** Estado: cofres sin abrir + progreso (rutinas hacia el próximo cofre y morado). */
  async state(userId: string) {
    const [chests, done] = await Promise.all([
      this.prisma.chest.findMany({
        where: { userId, openedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true, kind: true, source: true, createdAt: true },
      }),
      this.routinesDone(userId),
    ]);
    const earned = Math.floor(done / ROUTINES_PER_CHEST);
    return {
      cerrados: chests,
      rutinas: { hechas: done % ROUTINES_PER_CHEST, porCofre: ROUTINES_PER_CHEST },
      faltanMorado: chestsUntilMorado(earned),
    };
  }

  /** Rutinas completadas desde XP_START_DAY (cada fila completa = 1). */
  // Se ACUMULA (Oscar, 16 oct): cada rutina completada queda anotada en
  // routine_marks para siempre, así borrar la rutina o desmarcarla no descuenta
  // lo ya ganado (igual que el progreso/XP). La primera llamada rellena las marcas
  // con lo que ya estaba completado.
  private async routinesDone(userId: string): Promise<number> {
    const hechas = await this.prisma.completion.findMany({
      where: { userId, day: { gte: XP_START_DAY, lte: maxRewardDay() }, count: { gt: 0 }, item: { isHabit: false, date: null } },
      select: { itemId: true, day: true },
    });
    if (hechas.length) {
      await this.prisma.routineMark.createMany({ data: hechas.map((h) => ({ userId, itemId: h.itemId, day: h.day })), skipDuplicates: true });
    }
    return this.prisma.routineMark.count({ where: { userId } });
  }

  /**
   * Otorga los cofres por rutinas que falten (idempotente: `rutinas:<n>`). Lo llama
   * el completado. Devuelve los cofres NUEVOS (para la notificación).
   */
  async grantForRoutines(userId: string): Promise<{ id: string; kind: ChestKind }[]> {
    const earned = Math.floor((await this.routinesDone(userId)) / ROUTINES_PER_CHEST);
    if (earned === 0) return [];
    const have = await this.prisma.chest.count({ where: { userId, source: 'rutinas' } });
    const nuevos: { id: string; kind: ChestKind }[] = [];
    for (let n = have + 1; n <= earned; n++) {
      const c = await this.grant(userId, isMoradoChest(n) ? 'morado' : 'comun', 'rutinas', `rutinas:${n}`);
      if (c) nuevos.push(c);
    }
    return nuevos;
  }

  /**
   * "Ver anuncio = 1 cofre común". Igual que /coins/ad-reward confía en el cliente
   * (falta SSV de AdMob): la defensa es ADS_ENABLED y la idempotencia
   * por visionado (watchId). Sin tope diario (Oscar, 15 oct).
   */
  async grantFromAd(userId: string, watchId?: string) {
    const raw = (this.config.get<string>('ADS_ENABLED') ?? '').trim().toLowerCase();
    if (raw !== 'true' && raw !== '1') throw new ForbiddenException('Los anuncios no están habilitados.');
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
    const day = localNow(user?.timezone ?? 'UTC').day;
    const prefix = adPrefix(day);
    const id = watchId && /^[A-Za-z0-9_-]{8,80}$/.test(watchId) ? watchId : randomUUID();
    const prev = await this.prisma.chest.findUnique({
      where: { userId_sourceKey: { userId, sourceKey: prefix + id } },
      select: { id: true, kind: true },
    });
    if (prev) return prev;
    return this.grant(userId, 'comun', 'anuncio', prefix + id);
  }

  /** Crea un cofre si no existía con esa clave. */
  async grant(userId: string, kind: ChestKind, source: string, sourceKey: string) {
    try {
      const c = await this.prisma.chest.create({ data: { userId, kind, source, sourceKey }, select: { id: true, kind: true } });
      return c;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return null;
      throw e;
    }
  }

  /** Abre el cofre: sortea, entrega y guarda el premio. Abrir dos veces devuelve el mismo. */
  async open(userId: string, chestId: string): Promise<{ kind: ChestKind; prize: Prize }> {
    const chest = await this.prisma.chest.findFirst({ where: { id: chestId, userId } });
    if (!chest) throw new NotFoundException();
    if (chest.openedAt && chest.prize) return { kind: chest.kind, prize: chest.prize as unknown as Prize };

    let prize = pickPrize(chest.kind, randomInt(0, tableTotal(chest.kind)));
    if (prize.type === 'fondo') {
      const owned = await this.prisma.userItem.findMany({ where: { userId, sku: { startsWith: 'fondo.' } }, select: { sku: true } });
      const libres = CHEST_FONDOS.filter((f) => !owned.some((o) => o.sku === `fondo.${f}`));
      prize = libres.length
        ? { type: 'fondo', fondoId: libres[randomInt(0, libres.length)] }
        : { type: 'geckcoin', amount: FONDO_FALLBACK_GECKCOIN };
    }

    // Marca abierto SOLO si nadie lo abrió en paralelo (updateMany condicional).
    const upd = await this.prisma.chest.updateMany({
      where: { id: chestId, userId, openedAt: null },
      data: { openedAt: new Date(), prize: prize as unknown as Prisma.InputJsonValue },
    });
    if (upd.count === 0) {
      const again = await this.prisma.chest.findUniqueOrThrow({ where: { id: chestId } });
      return { kind: again.kind, prize: again.prize as unknown as Prize };
    }
    await this.deliver(userId, chestId, prize);
    return { kind: chest.kind, prize };
  }

  private async deliver(userId: string, chestId: string, prize: Prize): Promise<void> {
    const key = `chest:${chestId}`;
    switch (prize.type) {
      case 'geckcoin':
      case 'gcoin':
        await this.coins.credit({
          userId,
          currency: prize.type === 'gcoin' ? Currency.gcoin : Currency.geckcoin,
          delta: prize.amount,
          reason: 'chest',
          idempotencyKey: key,
          meta: { chestId },
        });
        return;
      case 'xp':
        await this.prisma.xpBonus.upsert({
          where: { userId_idempotencyKey: { userId, idempotencyKey: key } },
          create: { userId, delta: prize.amount, reason: 'chest', idempotencyKey: key },
          update: {},
        });
        return;
      case 'item':
        await this.prisma.inventoryItem.upsert({
          where: { userId_kind: { userId, kind: prize.kind } },
          create: { userId, kind: prize.kind, qty: prize.amount },
          update: { qty: { increment: prize.amount } },
        });
        return;
      case 'fondo':
        if (prize.fondoId) {
          await this.prisma.userItem.create({
            data: { userId, sku: `fondo.${prize.fondoId}`, paidAmount: 0, paidIn: Currency.geckcoin, source: 'chest' },
          });
        }
        return;
    }
  }
}
