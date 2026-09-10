import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaCompletionRepository } from './prisma-completion.repository';

function fakePrisma() {
  const prisma: {
    item: { findFirst: jest.Mock };
    completion: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  } = {
    item: {
      findFirst: jest.fn().mockResolvedValue({ id: 'i1' }),
    },
    completion: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'c1',
          userId: 'u1',
          completedAt: data.completedAt ?? null,
          ...data,
        }),
      ),
      update: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'c1',
          userId: 'u1',
          itemId: 'i1',
          day: '2026-09-10',
          count: 0,
          completedAt: null,
          timerEndsAt: null,
          ...data,
        }),
      ),
      delete: jest.fn().mockResolvedValue(undefined),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => Promise<unknown>) =>
    fn(prisma),
  );
  return prisma;
}

describe('PrismaCompletionRepository.setCount — un solo cronómetro', () => {
  it('409 si ya hay otro timer futuro en otro hábito', async () => {
    const prisma = fakePrisma();
    prisma.completion.findFirst.mockResolvedValue({ id: 'otro' });
    const repo = new PrismaCompletionRepository(prisma as never);
    const ends = new Date(Date.now() + 30 * 60_000);

    await expect(repo.setCount('u1', 'i1', '2026-09-10', 0, ends)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.completion.create).not.toHaveBeenCalled();
  });

  it('guarda count 0 + timer (repetición empezada, todavía no suma)', async () => {
    const prisma = fakePrisma();
    const repo = new PrismaCompletionRepository(prisma as never);
    const ends = new Date(Date.now() + 30 * 60_000);

    const res = await repo.setCount('u1', 'i1', '2026-09-10', 0, ends);

    expect(res.status).toBe('on');
    expect(prisma.completion.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'u1',
        itemId: 'i1',
        day: '2026-09-10',
        count: 0,
        timerEndsAt: ends,
        completedAt: null,
      }),
    });
  });

  it('404 si el item no es del usuario', async () => {
    const prisma = fakePrisma();
    prisma.item.findFirst.mockResolvedValue(null);
    const repo = new PrismaCompletionRepository(prisma as never);

    await expect(repo.setCount('u1', 'i-ajeno', '2026-09-10', 1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('PrismaCompletionRepository.finalizeExpiredTimers', () => {
  it('suma 1, limpia el timer y no se pasa de las veces/día', async () => {
    const prisma = fakePrisma();
    prisma.completion.findMany.mockResolvedValue([
      {
        id: 'c1',
        count: 1,
        completedAt: new Date('2026-09-10T10:00:00.000Z'),
        item: { targetType: 'daily', targetCount: 2 },
      },
    ]);
    const repo = new PrismaCompletionRepository(prisma as never);

    const n = await repo.finalizeExpiredTimers('u1');

    expect(n).toBe(1);
    expect(prisma.completion.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: {
        count: 2,
        timerEndsAt: null,
        completedAt: expect.any(Date),
      },
    });
  });
});
