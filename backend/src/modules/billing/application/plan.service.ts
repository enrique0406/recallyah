import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import {
  FREE_LIMITS,
  ITEM_KIND_LABEL,
  itemKind,
  type ItemKind,
} from '../../../core/domain/plan-limits';

const KINDS: ItemKind[] = ['routine', 'habit', 'event'];

// D4 — Política de downgrade Pro → Free: CONSERVAR TODO, CONGELAR EL EXCESO.
//
// Bloquear solo la CREACIÓN no alcanza: los items son editables, así que alguien
// pagaría un mes, crearía 40 hábitos y después los reciclaría editándolos para
// siempre. Por eso el exceso se congela: se ve, conserva historial/puntos/racha,
// pero no se puede completar ni editar, y no genera recordatorios. Nunca se borra
// nada, y al volver a Pro se descongela solo.
//
// Diferencia con el spec original: el spec daba 7 días para elegir y recién ahí
// auto-seleccionaba. Eso deja una ventana de 7 días con TODO desbloqueado gratis
// (el agujero que el congelamiento venía a tapar). Acá se congela YA, con el
// criterio más benévolo posible — se quedan activos los de uso MÁS RECIENTE —, y
// el usuario puede rearmar la selección cuando quiera desde la app. Nadie pierde
// nada y no hay mes gratis de regalo.
@Injectable()
export class PlanService {
  private readonly logger = new Logger(PlanService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Alinea los items del usuario con su plan vigente. Idempotente: se puede llamar
   * después de cada cambio de plan (compra, webhook, cron, grant manual).
   */
  async syncPlan(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isPro: true },
    });
    if (!user) return;

    if (user.isPro) {
      const { count } = await this.prisma.item.updateMany({
        where: { userId, frozenAt: { not: null } },
        data: { frozenAt: null },
      });
      if (count > 0) this.logger.log(`Pro: descongelados ${count} items de ${userId}`);
      return;
    }

    await this.freezeExcess(userId);
  }

  /**
   * Congela los items activos que exceden el cupo del plan gratis. El cupo es POR
   * TIPO (2 rutinas · 5 hábitos · 3 eventos): de cada tipo se quedan activos los
   * de uso más reciente, hasta su tope.
   */
  private async freezeExcess(userId: string): Promise<void> {
    const activos = await this.prisma.item.findMany({
      where: { userId, archived: false },
      select: { id: true, createdAt: true, date: true, isHabit: true },
    });
    const excede = KINDS.some(
      (k) => activos.filter((it) => itemKind(it) === k).length > FREE_LIMITS[k],
    );
    if (!excede) {
      // Cabe todo lo ACTIVO: se libera lo que había quedado congelado de un downgrade
      // viejo. Los archivados NO se tocan: si los descongeláramos, al restaurarlos
      // volverían a chocar contra el cupo y el estado quedaba incoherente (un item
      // "libre" que no se puede activar). Se descongelan cuando corresponde: al
      // restaurarlos entra `assertFreeSlot`, y al volver a Pro `syncPlan` libera todo.
      await this.prisma.item.updateMany({
        where: { userId, archived: false, frozenAt: { not: null } },
        data: { frozenAt: null },
      });
      return;
    }

    const orden = await this.porUsoReciente(userId, activos);
    const tipoDe = new Map(activos.map((it) => [it.id, itemKind(it)]));
    const activosIds = KINDS.flatMap((k) =>
      orden.filter((id) => tipoDe.get(id) === k).slice(0, FREE_LIMITS[k]),
    );
    await this.applySelection(userId, activosIds);
    this.logger.log(
      `Free: ${activos.length - activosIds.length} items congelados para ${userId}`,
    );
  }

  /**
   * El usuario elige qué items quedan ACTIVOS (el resto se congela). Es la pantalla
   * de selección del downgrade, y también el "intercambio" posterior: descongelar
   * uno congelando otro.
   */
  async setActiveSelection(userId: string, itemIds: string[]): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isPro: true },
    });
    if (user?.isPro) return; // un Pro no tiene nada que elegir: le entran todos

    // Los ids tienen que ser SUYOS y no estar archivados. Sin esto, mandar el id de
    // otro usuario haría un update sobre algo ajeno.
    const propios = await this.prisma.item.findMany({
      where: { userId, archived: false, id: { in: itemIds } },
      select: { id: true, date: true, isHabit: true },
    });
    if (propios.length !== itemIds.length) {
      throw new ForbiddenException('Alguno de esos elementos no existe o no es tuyo.');
    }

    // El tope es POR TIPO: no alcanza con no pasarse del total.
    for (const k of KINDS) {
      const n = propios.filter((it) => itemKind(it) === k).length;
      if (n > FREE_LIMITS[k]) {
        throw new ForbiddenException(
          `El plan gratis permite ${FREE_LIMITS[k]} ${ITEM_KIND_LABEL[k]}.`,
        );
      }
    }

    await this.applySelection(userId, itemIds);
  }

  private async applySelection(userId: string, activosIds: string[]): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.item.updateMany({
        where: { userId, archived: false, id: { in: activosIds } },
        data: { frozenAt: null },
      }),
      this.prisma.item.updateMany({
        where: { userId, archived: false, id: { notIn: activosIds }, frozenAt: null },
        data: { frozenAt: now },
      }),
    ]);
  }

  /**
   * Ids ordenados por uso MÁS RECIENTE (última completion; si nunca se completó,
   * por fecha de creación). Es el criterio de la auto-selección: quedarse con lo
   * que la persona está usando de verdad, no con lo que creó primero.
   */
  private async porUsoReciente(
    userId: string,
    items: { id: string; createdAt: Date }[],
  ): Promise<string[]> {
    const ultimas = await this.prisma.completion.groupBy({
      by: ['itemId'],
      where: { userId },
      _max: { day: true },
    });
    const ultimoUso = new Map(ultimas.map((u) => [u.itemId, u._max.day ?? '']));

    return [...items]
      .sort((a, b) => {
        const ua = ultimoUso.get(a.id) ?? '';
        const ub = ultimoUso.get(b.id) ?? '';
        if (ua !== ub) return ub.localeCompare(ua); // más reciente primero
        return b.createdAt.getTime() - a.createdAt.getTime();
      })
      .map((i) => i.id);
  }

  /**
   * Un item congelado no se completa ni se edita. Lo llaman los casos de uso de
   * completions e items: la validación NO puede vivir solo en la UI, o se esquiva
   * pegándole a la API.
   */
  async assertNotFrozen(userId: string, itemId: string): Promise<void> {
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, userId },
      select: { frozenAt: true },
    });
    if (item?.frozenAt) throw this.congelado();
  }

  /** Igual, para varios ids a la vez (reordenar). Una sola query, no N. */
  async assertNoneFrozen(userId: string, itemIds: string[]): Promise<void> {
    if (itemIds.length === 0) return;
    const congelado = await this.prisma.item.findFirst({
      where: { userId, id: { in: itemIds }, frozenAt: { not: null } },
      select: { id: true },
    });
    if (congelado) throw this.congelado();
  }

  private congelado(): ForbiddenException {
    return new ForbiddenException(
      'Este elemento está congelado porque tu plan gratis no lo cubre. Pasá a Pro o activalo en lugar de otro.',
    );
  }
}
