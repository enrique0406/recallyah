import { ForbiddenException } from '@nestjs/common';
import { SetItemTagsUseCase, UpdateItemUseCase } from './item.use-cases';

// El congelamiento tiene que aguantar a alguien con curl, no solo a la UI.
//
// El bypass que estos tests fijan: mandar `archived: true` JUNTO con el resto del
// patch salteaba el guard y editaba el item congelado igual. Se pagaba un mes, se
// creaban 40 hábitos, y después se reciclaban editando los mismos para siempre —
// justo lo que el congelamiento venía a impedir.

const repo = () => ({ update: jest.fn().mockResolvedValue({}), setTags: jest.fn().mockResolvedValue(undefined) });
const prisma = () => ({ user: { findUnique: jest.fn().mockResolvedValue({ isPro: false }) } });

// PlanService que se comporta como el real ante un item congelado.
const planCongelado = () => ({
  assertNotFrozen: jest.fn().mockRejectedValue(new ForbiddenException('congelado')),
});

describe('UpdateItemUseCase — un item congelado no se edita', () => {
  it('rechaza editar el texto', async () => {
    const r = repo();
    const uc = new UpdateItemUseCase(r as never, prisma() as never, planCongelado() as never);

    await expect(uc.execute('u1', 'i1', { text: 'reciclado' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(r.update).not.toHaveBeenCalled();
  });

  it('DEJA archivarlo (es la única salida: sacárselo de encima)', async () => {
    const r = repo();
    const plan = planCongelado();
    const uc = new UpdateItemUseCase(r as never, prisma() as never, plan as never);

    await uc.execute('u1', 'i1', { archived: true });

    expect(plan.assertNotFrozen).not.toHaveBeenCalled();
    expect(r.update).toHaveBeenCalled();
  });

  it('NO deja colar una edición disfrazada de archivado (el bypass)', async () => {
    const r = repo();
    const uc = new UpdateItemUseCase(r as never, prisma() as never, planCongelado() as never);

    await expect(
      uc.execute('u1', 'i1', { archived: true, text: 'reciclado', reminderTime: '07:00' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.update).not.toHaveBeenCalled();
  });
});

describe('SetItemTagsUseCase — cambiar tags también es editar', () => {
  it('rechaza re-etiquetar un item congelado', async () => {
    const r = repo();
    const uc = new SetItemTagsUseCase(r as never, planCongelado() as never);

    await expect(uc.execute('u1', 'i1', ['t1'])).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.setTags).not.toHaveBeenCalled();
  });
});
