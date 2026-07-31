import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { COINS_REPOSITORY, type CoinsRepository, type CoinBalances } from '../../coins/domain/coins.repository.port';
import { ListAppDaysUseCase } from '../../app-days/application/use-cases/app-day.use-cases';
import { connectionStreak } from '../../../core/domain/connection-streak';
import { AdminUserLookupService } from './admin-user-lookup.service';

export interface UserProfileSummary {
  userId: string;
  email: string;
  name: string | null;
  createdAt: Date;
  streak: number;
  coins: CoinBalances;
  activeItems: number;
  /** "YYYY-MM-DD" del último día con actividad registrada, o null si nunca abrió la app. */
  lastActivity: string | null;
}

// Perfil de solo lectura para el backoffice. A propósito NO reinventa nada:
//   · streak    → connectionStreak sobre los mismos app_days que ya calcula el
//                 cliente (ver core/domain/connection-streak.ts).
//   · coins     → el mismo CoinsRepository que usa GET /coins.
//   · #activos  → mismo criterio de "activo" que PlanService (archived: false).
@Injectable()
export class AdminProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookup: AdminUserLookupService,
    @Inject(COINS_REPOSITORY) private readonly coinsRepo: CoinsRepository,
    private readonly listAppDays: ListAppDaysUseCase,
  ) {}

  async getProfile(idOrEmail: string): Promise<UserProfileSummary> {
    const user = await this.lookup.findByIdOrEmail(idOrEmail);

    const [appDays, coins, activeItems] = await Promise.all([
      this.listAppDays.execute(user.id),
      this.coinsRepo.balances(user.id),
      this.prisma.item.count({ where: { userId: user.id, archived: false } }),
    ]);

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      streak: connectionStreak(appDays),
      coins,
      activeItems,
      lastActivity: appDays.length > 0 ? [...appDays].sort().at(-1)! : null,
    };
  }
}
