import { ForbiddenException } from '@nestjs/common';
import { PlanService } from './plan.service';
import { FREE_LIMITS } from '../../../core/domain/plan-limits';

// La mayoría de los casos usa HÁBITOS (cupo de 5); el cupo es POR TIPO.
const TOPE = FREE_LIMITS.habit;

// Congelamiento del downgrade (D4). Acá un bug cuesta de las dos formas:
//  · demasiado permisivo → todos usan Pro gratis;
//  · demasiado agresivo  → le congelás items a alguien que PAGÓ.

type Item = {
  id: string;
  createdAt: Date;
  frozenAt: Date | null;
  archived: boolean;
  date: string | null;
  isHabit: boolean;
};

// Prisma falso, con estado real: los updateMany aplican de verdad sobre los items,
// así podemos afirmar sobre el RESULTADO y no sobre "se llamó al método X".
function fakePrisma(opts: { isPro: boolean; items: Item[]; ultimoUso?: Record<string, string> }) {
  const { items } = opts;
  const matches = (where: Record<string, unknown>, it: Item): boolean => {
    if (where.archived !== undefined && it.archived !== where.archived) return false;
    if (where.frozenAt !== undefined) {
      const f = where.frozenAt as { not?: null } | null;
      if (f === null && it.frozenAt !== null) return false;
      if (f && 'not' in f && it.frozenAt === null) return false;
    }
    const id = where.id as { in?: string[]; notIn?: string[] } | string | undefined;
    if (typeof id === 'object' && id) {
      if (id.in && !id.in.includes(it.id)) return false;
      if (id.notIn && id.notIn.includes(it.id)) return false;
    }
    return true;
  };

  return {
    user: {
      findUnique: jest.fn().mockResolvedValue({ isPro: opts.isPro }),
    },
    item: {
      findMany: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(items.filter((it) => matches(where, it))),
      ),
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(items.find((it) => it.id === where.id) ?? null),
      ),
      updateMany: jest.fn(
        ({ where, data }: { where: Record<string, unknown>; data: { frozenAt: Date | null } }) => {
          const afectados = items.filter((it) => matches(where, it));
          for (const it of afectados) it.frozenAt = data.frozenAt;
          return Promise.resolve({ count: afectados.length });
        },
      ),
    },
    completion: {
      groupBy: jest.fn(() =>
        Promise.resolve(
          Object.entries(opts.ultimoUso ?? {}).map(([itemId, day]) => ({
            itemId,
            _max: { day },
          })),
        ),
      ),
    },
    // Las dos updateMany de applySelection van en transacción: acá basta con
    // esperarlas (ya se ejecutaron al construirse las promesas).
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

type Kind = 'routine' | 'habit' | 'event';
const item = (id: string, dias: number, frozen = false, kind: Kind = 'habit'): Item => ({
  id,
  createdAt: new Date(Date.now() - dias * 86_400_000),
  frozenAt: frozen ? new Date() : null,
  archived: false,
  date: kind === 'event' ? '2026-10-20' : null,
  isHabit: kind === 'habit',
});

const svc = (prisma: ReturnType<typeof fakePrisma>) =>
  new PlanService(prisma as never);

describe('PlanService — congelamiento del downgrade', () => {
  it('a un usuario Pro no le congela NADA, por muchos items que tenga', async () => {
    const items = Array.from({ length: 40 }, (_, i) => item(`i${i}`, i));
    const prisma = fakePrisma({ isPro: true, items });

    await svc(prisma).syncPlan('u1');

    expect(items.filter((i) => i.frozenAt !== null)).toHaveLength(0);
  });

  it('al volver a Pro DESCONGELA lo que el plan gratis había congelado', async () => {
    // El bug real que apareció verificando en device: activar Pro no descongelaba.
    const items = [item('a', 1, true), item('b', 2, true), item('c', 3)];
    const prisma = fakePrisma({ isPro: true, items });

    await svc(prisma).syncPlan('u1');

    expect(items.every((i) => i.frozenAt === null)).toBe(true);
  });

  it('en Free, deja activos exactamente el tope del tipo y congela el resto', async () => {
    const items = Array.from({ length: TOPE + 3 }, (_, i) => item(`i${i}`, i));
    const prisma = fakePrisma({ isPro: false, items });

    await svc(prisma).syncPlan('u1');

    expect(items.filter((i) => i.frozenAt === null)).toHaveLength(TOPE);
    expect(items.filter((i) => i.frozenAt !== null)).toHaveLength(3);
  });

  it('en Free con items JUSTO en el límite, no congela ninguno', async () => {
    const items = Array.from({ length: TOPE }, (_, i) => item(`i${i}`, i));
    const prisma = fakePrisma({ isPro: false, items });

    await svc(prisma).syncPlan('u1');

    expect(items.filter((i) => i.frozenAt !== null)).toHaveLength(0);
  });

  it('conserva ACTIVOS los de uso más reciente (no los más viejos ni los primeros)', async () => {
    // 3 items, tope simulado por uso: el que se usó ayer sobrevive; el que no se usó
    // nunca, cae. Con TOPE items de relleno recién usados.
    const relleno = Array.from({ length: TOPE - 1 }, (_, i) => item(`r${i}`, 100));
    const usadoAyer = item('reciente', 500);
    const nuncaUsado = item('viejo', 400);
    const items = [...relleno, usadoAyer, nuncaUsado];

    const ultimoUso: Record<string, string> = { reciente: '2026-07-12' };
    for (const r of relleno) ultimoUso[r.id] = '2026-07-13';

    const prisma = fakePrisma({ isPro: false, items, ultimoUso });
    await svc(prisma).syncPlan('u1');

    expect(usadoAyer.frozenAt).toBeNull(); // se usó → sobrevive
    expect(nuncaUsado.frozenAt).not.toBeNull(); // nunca se usó → se congela
  });

  it('la selección del usuario respeta el tope (mandar de más es 403)', async () => {
    const items = Array.from({ length: TOPE + 2 }, (_, i) => item(`i${i}`, i));
    const prisma = fakePrisma({ isPro: false, items });

    await expect(
      svc(prisma).setActiveSelection(
        'u1',
        items.map((i) => i.id),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('la selección NO deja tocar items de otro usuario', async () => {
    const items = [item('mio', 1)];
    const prisma = fakePrisma({ isPro: false, items });

    await expect(svc(prisma).setActiveSelection('u1', ['mio', 'ajeno'])).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('el intercambio descongela el elegido y congela al que sale', async () => {
    const activos = Array.from({ length: TOPE }, (_, i) => item(`a${i}`, i));
    const congelado = item('z', 99, true);
    const items = [...activos, congelado];
    const prisma = fakePrisma({ isPro: false, items });

    // Elijo todos los activos menos uno + el congelado.
    const seleccion = [...activos.slice(0, TOPE - 1).map((i) => i.id), 'z'];
    await svc(prisma).setActiveSelection('u1', seleccion);

    expect(congelado.frozenAt).toBeNull(); // entró
    expect(activos[TOPE - 1].frozenAt).not.toBeNull(); // salió el que no elegí
    expect(items.filter((i) => i.frozenAt === null)).toHaveLength(TOPE);
  });

  it('el tope es POR TIPO: congela solo el tipo que se pasa', async () => {
    // 4 rutinas (tope 2), 5 hábitos (justo en el tope) y 1 evento (tope 3).
    const rutinas = Array.from({ length: 4 }, (_, i) => item(`r${i}`, i, false, 'routine'));
    const habitos = Array.from({ length: 5 }, (_, i) => item(`h${i}`, i, false, 'habit'));
    const evento = item('e0', 1, false, 'event');
    const items = [...rutinas, ...habitos, evento];
    const prisma = fakePrisma({ isPro: false, items });

    await svc(prisma).syncPlan('u1');

    expect(rutinas.filter((i) => i.frozenAt === null)).toHaveLength(FREE_LIMITS.routine);
    expect(habitos.every((i) => i.frozenAt === null)).toBe(true);
    expect(evento.frozenAt).toBeNull();
  });

  it('la selección rechaza pasarse en UN tipo aunque el total entre', async () => {
    const rutinas = Array.from({ length: 3 }, (_, i) => item(`r${i}`, i, false, 'routine'));
    const prisma = fakePrisma({ isPro: false, items: rutinas });

    await expect(
      svc(prisma).setActiveSelection('u1', rutinas.map((i) => i.id)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('un item congelado no se puede completar ni editar (403)', async () => {
    const congelado = item('x', 1, true);
    const prisma = fakePrisma({ isPro: false, items: [congelado] });

    await expect(svc(prisma).assertNotFrozen('u1', 'x')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('un item activo se puede tocar sin problema', async () => {
    const activo = item('x', 1);
    const prisma = fakePrisma({ isPro: false, items: [activo] });

    await expect(svc(prisma).assertNotFrozen('u1', 'x')).resolves.toBeUndefined();
  });
});
