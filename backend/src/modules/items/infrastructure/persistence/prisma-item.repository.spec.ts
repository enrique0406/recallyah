import { NotFoundException } from '@nestjs/common';
import { PrismaItemRepository } from './prisma-item.repository';

// Fija el fix de "borrar un evento/hábito no debe perder progreso histórico":
// `delete()` tiene que ser un tombstone (`deletedAt`), NUNCA un
// `prisma.item.delete` real — eso es lo que antes disparaba el ON DELETE CASCADE
// del schema y se llevaba las completions (y con ellas los puntos ya ganados).
// Ver el comentario de `deletedAt` en schema.prisma y en el propio repo.

function fakePrisma() {
  return {
    item: {
      delete: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  };
}

describe('PrismaItemRepository.delete — tombstone, no DELETE físico', () => {
  it('nunca llama a prisma.item.delete', async () => {
    const prisma = fakePrisma();
    prisma.item.findFirst.mockResolvedValue({ id: 'i1' }); // ensureOwned
    const repo = new PrismaItemRepository(prisma as never);

    await repo.delete('u1', 'i1');

    expect(prisma.item.delete).not.toHaveBeenCalled();
  });

  it('marca deletedAt y archived en vez de borrar la fila', async () => {
    const prisma = fakePrisma();
    prisma.item.findFirst.mockResolvedValue({ id: 'i1' });
    const repo = new PrismaItemRepository(prisma as never);

    await repo.delete('u1', 'i1');

    expect(prisma.item.update).toHaveBeenCalledWith({
      where: { id: 'i1' },
      data: { deletedAt: expect.any(Date), archived: true },
    });
  });

  it('404 si el item ya no existe (ya borrado, o de otro usuario)', async () => {
    const prisma = fakePrisma();
    prisma.item.findFirst.mockResolvedValue(null);
    const repo = new PrismaItemRepository(prisma as never);

    await expect(repo.delete('u1', 'i1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.item.update).not.toHaveBeenCalled();
  });
});

describe('PrismaItemRepository — un item borrado queda invisible pero no se toca su historial', () => {
  it('findAllByUser excluye deletedAt != null', async () => {
    const prisma = fakePrisma();
    const repo = new PrismaItemRepository(prisma as never);

    await repo.findAllByUser('u1');

    expect(prisma.item.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1', deletedAt: null } }),
    );
  });

  it('findById lo trata como inexistente', async () => {
    const prisma = fakePrisma();
    prisma.item.findFirst.mockResolvedValue(null);
    const repo = new PrismaItemRepository(prisma as never);

    const found = await repo.findById('u1', 'i1');

    expect(found).toBeNull();
    expect(prisma.item.findFirst).toHaveBeenCalledWith({
      where: { id: 'i1', userId: 'u1', deletedAt: null },
    });
  });

  it('countActiveByUser no lo cuenta para el cupo del plan', async () => {
    const prisma = fakePrisma();
    const repo = new PrismaItemRepository(prisma as never);

    await repo.countActiveByUser('u1');

    expect(prisma.item.count).toHaveBeenCalledWith({
      where: { userId: 'u1', archived: false, deletedAt: null },
    });
  });
});
