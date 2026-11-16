import { ForbiddenException } from '@nestjs/common';
import { ArchiveItemUseCase, CreateItemUseCase, DeleteItemUseCase, SetItemTagsUseCase, UpdateItemUseCase } from './item.use-cases';

// El congelamiento tiene que aguantar a alguien con curl, no solo a la UI.
//
// El bypass que estos tests fijan: mandar `archived: true` JUNTO con el resto del
// patch salteaba el guard y editaba el item congelado igual. Se pagaba un mes, se
// creaban 40 hábitos, y después se reciclaban editando los mismos para siempre —
// justo lo que el congelamiento venía a impedir.

const repo = () => ({ update: jest.fn().mockResolvedValue({}), setTags: jest.fn().mockResolvedValue(undefined) });
const prisma = () => ({
  user: { findUnique: jest.fn().mockResolvedValue({ isPro: false }) },
  item: { findFirst: jest.fn().mockResolvedValue(null) }, // una rutina propia (no de un gimnasio)
});
// Una carpeta que vino de la rutina de un gimnasio.
const prismaGym = () => ({ ...prisma(), item: { findFirst: jest.fn().mockResolvedValue({ gymAssignmentId: 'a1' }) } });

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
    const uc = new SetItemTagsUseCase(r as never, planCongelado() as never, prisma() as never);

    await expect(uc.execute('u1', 'i1', ['t1'])).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.setTags).not.toHaveBeenCalled();
  });
});

// Cupo del plan gratis POR TIPO: 2 rutinas · 5 hábitos · 3 eventos.
describe('Cupo por tipo del plan gratis', () => {
  // Repo falso que cuenta cuántos activos hay de cada tipo.
  const repoConConteo = (porTipo: Record<string, number>, actual?: { date: string | null; isHabit: boolean; archived: boolean }) => ({
    countActiveByUserAndKind: jest.fn((_u: string, kind: string) => Promise.resolve(porTipo[kind] ?? 0)),
    findById: jest.fn().mockResolvedValue(actual ?? null),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
  });
  const planLibre = () => ({ assertNotFrozen: jest.fn().mockResolvedValue(undefined) });

  it('con 2 rutinas no deja crear una tercera', async () => {
    const r = repoConConteo({ routine: 2 });
    const uc = new CreateItemUseCase(r as never, prisma() as never);
    await expect(uc.execute('u1', { text: 'otra', isHabit: false })).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.create).not.toHaveBeenCalled();
  });

  it('con 2 rutinas SÍ deja crear un hábito (el cupo es por tipo)', async () => {
    const r = repoConConteo({ routine: 2, habit: 4 });
    const uc = new CreateItemUseCase(r as never, prisma() as never);
    await uc.execute('u1', { text: 'agua', isHabit: true });
    expect(r.create).toHaveBeenCalled();
  });

  it('un evento (con fecha) cuenta en el cupo de eventos', async () => {
    const r = repoConConteo({ event: 3 });
    const uc = new CreateItemUseCase(r as never, prisma() as never);
    await expect(uc.execute('u1', { text: 'cita', date: '2026-10-20', isHabit: false })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('convertir una rutina en hábito revisa el cupo de hábitos', async () => {
    const r = repoConConteo({ habit: 5 }, { date: null, isHabit: false, archived: false });
    const uc = new UpdateItemUseCase(r as never, prisma() as never, planLibre() as never);
    await expect(uc.execute('u1', 'i1', { isHabit: true })).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.update).not.toHaveBeenCalled();
  });

  it('editar el texto de un item activo no toca el cupo', async () => {
    const r = repoConConteo({ routine: 9 }, { date: null, isHabit: false, archived: false });
    const uc = new UpdateItemUseCase(r as never, prisma() as never, planLibre() as never);
    await uc.execute('u1', 'i1', { text: 'nuevo nombre' });
    expect(r.update).toHaveBeenCalled();
  });
});

// Las rutinas de un gimnasio las cambia SOLO el gimnasio (Board). Se valida en el servidor.
describe('Rutinas de un gimnasio — la persona no las modifica', () => {
  const libre = () => ({ assertNotFrozen: jest.fn().mockResolvedValue(undefined) });

  it('no deja editar el texto, los días ni los recordatorios', async () => {
    const r = repo();
    const uc = new UpdateItemUseCase(r as never, prismaGym() as never, libre() as never);
    await expect(uc.execute('u1', 'i1', { text: 'mi versión' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.update).not.toHaveBeenCalled();
  });

  it('no deja pausarla (archivar)', async () => {
    const r = repo();
    const uc = new ArchiveItemUseCase(r as never, prismaGym() as never);
    await expect(uc.execute('u1', 'i1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.update).not.toHaveBeenCalled();
  });

  it('no deja borrarla', async () => {
    const del = jest.fn();
    const uc = new DeleteItemUseCase({ delete: del } as never, { execute: jest.fn() } as never, prismaGym() as never);
    await expect(uc.execute('u1', 'i1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(del).not.toHaveBeenCalled();
  });

  it('no deja cambiarle las etiquetas', async () => {
    const r = repo();
    const uc = new SetItemTagsUseCase(r as never, libre() as never, prismaGym() as never);
    await expect(uc.execute('u1', 'i1', ['t1'])).rejects.toBeInstanceOf(ForbiddenException);
    expect(r.setTags).not.toHaveBeenCalled();
  });

  it('una rutina propia (no de gimnasio) sigue editándose normal', async () => {
    const r = repo();
    const uc = new UpdateItemUseCase(r as never, prisma() as never, libre() as never);
    await uc.execute('u1', 'i1', { text: 'mía' });
    expect(r.update).toHaveBeenCalled();
  });
});
