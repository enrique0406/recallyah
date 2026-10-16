import { Inject, Injectable } from '@nestjs/common';
import { PlanService } from '../../../billing/application/plan.service';
import {
  COMPLETION_REPOSITORY,
  type CompletionRepository,
} from '../../domain/completion.repository.port';
import type {
  CompletionEntity,
  ToggleResultWithPoints,
} from '../../domain/completion.entity';
import { RecalcPetPointsUseCase } from '../../../pet/application/use-cases/pet.use-cases';
import { CompletionCoinsService } from '../completion-coins.service';
import { ChestsService } from '../../../chests/chests.service';
import { InventoryService } from '../../../inventory/inventory.service';
import { LeagueXpService } from '../../../ligas/application/league-xp.service';

// Un item CONGELADO (exceso del plan gratis tras bajar de Pro) no se puede
// completar. El chequeo vive acá, en el servidor, y no solo en la UI: si no,
// bastaría con pegarle a la API a mano para seguir usando 40 hábitos gratis.
//
// Marcar y desmarcar cambian los puntos del gecko, así que los DOS casos de uso
// recalculan después de escribir. Ojo: el palomeo real de la app va por `set`, no por
// `toggle` (toggle solo lo usan las rutinas) — enganchar uno solo dejaría el camino
// principal sin puntos.
@Injectable()
export class ToggleCompletionUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
    private readonly plan: PlanService,
    private readonly recalcPoints: RecalcPetPointsUseCase,
    private readonly coins: CompletionCoinsService,
    private readonly chests: ChestsService,
    private readonly inventory: InventoryService,
    private readonly ligaXp: LeagueXpService,
  ) {}
  async execute(
    userId: string,
    itemId: string,
    day: string,
  ): Promise<ToggleResultWithPoints> {
    await this.plan.assertNotFrozen(userId, itemId);
    const result = await this.repo.toggle(userId, itemId, day);
    await this.inventory.applyBoost(userId, itemId, day);
    const pet = await this.recalcPoints.execute(userId);
    const monedas = await this.coins.grant(userId, itemId, day);
    const cofres = await this.chests.grantForRoutines(userId);
    await this.ligaXp.syncUser(userId);
    return { ...result, puntos: pet.puntos, fase: pet.fase, monedas, cofres };
  }
}

@Injectable()
export class SetCompletionCountUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
    private readonly plan: PlanService,
    private readonly recalcPoints: RecalcPetPointsUseCase,
    private readonly coins: CompletionCoinsService,
    private readonly chests: ChestsService,
    private readonly inventory: InventoryService,
    private readonly ligaXp: LeagueXpService,
  ) {}
  async execute(
    userId: string,
    itemId: string,
    day: string,
    count: number,
    timerEndsAt?: Date | null,
  ): Promise<ToggleResultWithPoints> {
    await this.plan.assertNotFrozen(userId, itemId);
    const result = await this.repo.setCount(userId, itemId, day, count, timerEndsAt);
    await this.inventory.applyBoost(userId, itemId, day);
    const pet = await this.recalcPoints.execute(userId);
    const monedas = await this.coins.grant(userId, itemId, day);
    const cofres = await this.chests.grantForRoutines(userId);
    await this.ligaXp.syncUser(userId);
    return { ...result, puntos: pet.puntos, fase: pet.fase, monedas, cofres };
  }
}

// Cierra cronómetros vencidos (el cliente no reabrió la app) y recalcula puntos
// solo si realmente se marcó alguna repetición. Lo llama GET /data.
@Injectable()
export class FinalizeExpiredTimersUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
    private readonly recalcPoints: RecalcPetPointsUseCase,
  ) {}
  async execute(userId: string): Promise<number> {
    const n = await this.repo.finalizeExpiredTimers(userId);
    if (n > 0) await this.recalcPoints.execute(userId);
    return n;
  }
}

// Historial COMPLETO. Lo usa el motor de notificaciones, que deriva la racha de
// las completions y celebra hitos de hasta 365 días: acotarlo le rompería los
// hitos largos. Para la carga de la app usá ListRecentCompletionsUseCase.
@Injectable()
export class ListCompletionsUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
  ) {}
  execute(userId: string): Promise<CompletionEntity[]> {
    return this.repo.findAllByUser(userId);
  }
}

// Ventana del snapshot. 400 días y no 120: la racha se calcula EN EL CLIENTE a
// partir de estas filas, y el hito más largo es de 365 días — con 120, una racha
// de 200 días se vería como 120 y el hito de 365 no llegaría a existir nunca.
// 400 deja 35 días de margen y aun así corta el crecimiento infinito (un usuario
// de 5 años dejaba de mandar 5 años de historial en cada arranque).
export const SNAPSHOT_WINDOW_DAYS = 400;

@Injectable()
export class ListRecentCompletionsUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
  ) {}
  execute(userId: string): Promise<CompletionEntity[]> {
    return this.repo.findRecentByUser(userId, cutoffDay(SNAPSHOT_WINDOW_DAYS));
  }
}

// Día "YYYY-MM-DD" de hace N días. En UTC a propósito: el corte no necesita
// precisión de zona horaria (el margen de la ventana absorbe cualquier desfase de
// un día) y así no hay que resolver la tz del usuario para armar el snapshot.
function cutoffDay(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}
