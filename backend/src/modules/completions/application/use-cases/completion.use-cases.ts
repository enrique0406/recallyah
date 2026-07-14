import { Inject, Injectable } from '@nestjs/common';
import { PlanService } from '../../../billing/application/plan.service';
import {
  COMPLETION_REPOSITORY,
  type CompletionRepository,
} from '../../domain/completion.repository.port';
import type { CompletionEntity, ToggleResult } from '../../domain/completion.entity';

// Un item CONGELADO (exceso del plan gratis tras bajar de Pro) no se puede
// completar. El chequeo vive acá, en el servidor, y no solo en la UI: si no,
// bastaría con pegarle a la API a mano para seguir usando 40 hábitos gratis.
@Injectable()
export class ToggleCompletionUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
    private readonly plan: PlanService,
  ) {}
  async execute(userId: string, itemId: string, day: string): Promise<ToggleResult> {
    await this.plan.assertNotFrozen(userId, itemId);
    return this.repo.toggle(userId, itemId, day);
  }
}

@Injectable()
export class SetCompletionCountUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
    private readonly plan: PlanService,
  ) {}
  async execute(
    userId: string,
    itemId: string,
    day: string,
    count: number,
  ): Promise<ToggleResult> {
    await this.plan.assertNotFrozen(userId, itemId);
    return this.repo.setCount(userId, itemId, day, count);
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
