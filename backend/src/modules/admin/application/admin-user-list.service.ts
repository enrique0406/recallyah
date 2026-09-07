import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { connectionStreak } from '../../../core/domain/connection-streak';
import type { UserListQueryDto } from '../infrastructure/http/dto/admin-user-list.dto';

export interface UserListRow {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  isPro: boolean;
  proSource: string | null;
  /** "ios" | "android" | "web" | null — derivado de push tokens/subs. */
  platform: string | null;
  lastActivity: string | null;
  streak: number;
  activeItems: number;
}

export interface UserListPage {
  users: UserListRow[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_LIMIT = 25;

// ⚠️ Escala: enriquece TODAS las filas que pasan el filtro (una query de
// app_days / items / push tokens para ese conjunto) antes de ordenar y paginar,
// porque `streak` y `lastActive` se calculan en código, no son columnas. Con
// miles de usuarios va bien; con cientos de miles hay que materializar esos
// campos (columna o tabla derivada) y paginar en SQL.
@Injectable()
export class AdminUserListService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: UserListQueryDto): Promise<UserListPage> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? DEFAULT_LIMIT));
    const sort = query.sort ?? 'joined';
    const order: 'asc' | 'desc' = query.order ?? (sort === 'email' ? 'asc' : 'desc');

    const where = this.buildWhere(query);

    const users = await this.prisma.user.findMany({
      where,
      select: { id: true, email: true, name: true, createdAt: true, isPro: true, proSource: true },
    });
    const total = users.length;
    const ids = users.map((u) => u.id);

    // Enriquecimiento en lote (con ids=[] las queries devuelven vacío).
    const [appDays, items, pushTokens, pushSubs] = await Promise.all([
      this.prisma.appDay.findMany({
        where: { userId: { in: ids } },
        select: { userId: true, day: true },
      }),
      this.prisma.item.groupBy({
        by: ['userId'],
        where: { userId: { in: ids }, archived: false, deletedAt: null },
        _count: { _all: true },
        orderBy: { userId: 'asc' },
      }),
      this.prisma.pushToken.findMany({
        where: { userId: { in: ids } },
        orderBy: { createdAt: 'desc' },
        select: { userId: true, platform: true },
      }),
      this.prisma.pushSubscription.findMany({
        where: { userId: { in: ids } },
        select: { userId: true },
      }),
    ]);

    const daysByUser = new Map<string, string[]>();
    for (const d of appDays) {
      const arr = daysByUser.get(d.userId) ?? [];
      arr.push(d.day);
      daysByUser.set(d.userId, arr);
    }
    const itemsByUser = new Map(items.map((i) => [i.userId, i._count._all]));
    const platformByUser = new Map<string, string>();
    for (const t of pushTokens) if (!platformByUser.has(t.userId)) platformByUser.set(t.userId, t.platform);
    for (const s of pushSubs) if (!platformByUser.has(s.userId)) platformByUser.set(s.userId, 'web');

    let rows: UserListRow[] = users.map((u) => {
      const days = daysByUser.get(u.id) ?? [];
      return {
        id: u.id,
        email: u.email,
        name: u.name,
        createdAt: u.createdAt,
        isPro: u.isPro,
        proSource: u.proSource,
        platform: platformByUser.get(u.id) ?? null,
        lastActivity: days.length ? [...days].sort().at(-1)! : null,
        streak: connectionStreak(days),
        activeItems: itemsByUser.get(u.id) ?? 0,
      };
    });

    rows = this.sortRows(rows, sort, order);
    const start = (page - 1) * limit;

    return {
      users: rows.slice(start, start + limit),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  private buildWhere(query: UserListQueryDto): Prisma.UserWhereInput {
    const and: Prisma.UserWhereInput[] = [];

    const q = query.q?.trim();
    if (q) {
      if (UUID_RE.test(q)) {
        and.push({ id: q });
      } else {
        // Cada palabra tiene que aparecer en email o nombre.
        for (const term of q.split(/\s+/).filter(Boolean)) {
          and.push({
            OR: [{ email: { contains: term } }, { name: { contains: term } }],
          });
        }
      }
    }

    switch (query.plan) {
      case 'free':
        and.push({ isPro: false });
        break;
      case 'pro':
        and.push({ isPro: true });
        break;
      case 'pro_paid':
        and.push({ isPro: true, proSource: 'purchase' });
        break;
      case 'pro_granted':
        and.push({ isPro: true, proSource: 'grant' });
        break;
    }

    return and.length ? { AND: and } : {};
  }

  private sortRows(rows: UserListRow[], sort: string, order: 'asc' | 'desc'): UserListRow[] {
    const dir = order === 'asc' ? 1 : -1;
    const cmp: Record<string, (a: UserListRow, b: UserListRow) => number> = {
      joined: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
      email: (a, b) => a.email.localeCompare(b.email),
      streak: (a, b) => a.streak - b.streak,
      lastActive: (a, b) => (a.lastActivity ?? '').localeCompare(b.lastActivity ?? ''),
    };
    const fn = cmp[sort] ?? cmp.joined;
    return [...rows].sort((a, b) => fn(a, b) * dir);
  }
}
