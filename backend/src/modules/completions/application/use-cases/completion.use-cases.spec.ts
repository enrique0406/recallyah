import { ForbiddenException } from '@nestjs/common';
import {
  FinalizeExpiredTimersUseCase,
  SetCompletionCountUseCase,
  ToggleCompletionUseCase,
} from './completion.use-cases';

// Los puntos del gecko son la base de la progresión y, en breve, de la economía de
// monedas. El servidor es la autoridad: si una marca no dispara el recálculo, la
// columna se queda vieja y nadie se entera — los clientes calculan en local y siguen
// mostrando el número "bien" hasta que se recarga la app.
//
// La trampa concreta que estos tests fijan: el palomeo real de la app va por
// `set`, NO por `toggle` (toggle solo lo usan las rutinas). Enganchar el recálculo
// solo en `toggle` —que es lo que uno haría guiándose por el nombre— dejaría el
// camino principal sin puntos, y en una prueba manual rápida parecería funcionar.

const repo = () => ({
  toggle: jest.fn().mockResolvedValue({ status: 'on', completion: { id: 'c1' } }),
  setCount: jest.fn().mockResolvedValue({ status: 'on', completion: { id: 'c1' } }),
  finalizeExpiredTimers: jest.fn().mockResolvedValue(0),
});

const planLibre = () => ({ assertNotFrozen: jest.fn().mockResolvedValue(undefined) });

const planCongelado = () => ({
  assertNotFrozen: jest.fn().mockRejectedValue(new ForbiddenException('congelado')),
});

const coinsMock = () => ({ grant: jest.fn().mockResolvedValue(0) });
const chestsMock = () => ({ grantForRoutines: jest.fn().mockResolvedValue([]) });
const inventoryMock = () => ({ applyBoost: jest.fn().mockResolvedValue(undefined) });

const recalc = () => ({
  execute: jest.fn().mockResolvedValue({ puntos: 1250, fase: 2 }),
});

describe('ToggleCompletionUseCase', () => {
  it('recalcula los puntos después de marcar y los devuelve', async () => {
    const r = repo();
    const rc = recalc();
    const uc = new ToggleCompletionUseCase(r as never, planLibre() as never, rc as never, coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never);

    const res = await uc.execute('u1', 'i1', '2026-07-19');

    expect(r.toggle).toHaveBeenCalledWith('u1', 'i1', '2026-07-19');
    expect(rc.execute).toHaveBeenCalledWith('u1');
    expect(res).toMatchObject({ status: 'on', puntos: 1250, fase: 2 });
  });

  it('desmarcar también recalcula (los puntos bajan)', async () => {
    const r = repo();
    r.toggle.mockResolvedValue({ status: 'off', completion: null });
    const rc = recalc();
    const uc = new ToggleCompletionUseCase(r as never, planLibre() as never, rc as never, coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never);

    const res = await uc.execute('u1', 'i1', '2026-07-19');

    expect(rc.execute).toHaveBeenCalledWith('u1');
    expect(res.status).toBe('off');
  });

  it('un item congelado no marca ni recalcula', async () => {
    const r = repo();
    const rc = recalc();
    const uc = new ToggleCompletionUseCase(
      r as never,
      planCongelado() as never,
      rc as never,
      coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never,
    );

    await expect(uc.execute('u1', 'i1', '2026-07-19')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(r.toggle).not.toHaveBeenCalled();
    expect(rc.execute).not.toHaveBeenCalled();
  });
});

describe('SetCompletionCountUseCase — el camino que usa de verdad el palomeo', () => {
  it('recalcula los puntos después de fijar el contador', async () => {
    const r = repo();
    const rc = recalc();
    const uc = new SetCompletionCountUseCase(
      r as never,
      planLibre() as never,
      rc as never,
      coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never,
    );

    const res = await uc.execute('u1', 'i1', '2026-07-19', 3);

    expect(r.setCount).toHaveBeenCalledWith('u1', 'i1', '2026-07-19', 3, undefined);
    expect(rc.execute).toHaveBeenCalledWith('u1');
    expect(res).toMatchObject({ puntos: 1250, fase: 2 });
  });

  it('poner el contador en 0 (desmarcar) también recalcula', async () => {
    const r = repo();
    r.setCount.mockResolvedValue({ status: 'off', completion: null });
    const rc = recalc();
    const uc = new SetCompletionCountUseCase(
      r as never,
      planLibre() as never,
      rc as never,
      coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never,
    );

    await uc.execute('u1', 'i1', '2026-07-19', 0);

    expect(rc.execute).toHaveBeenCalledWith('u1');
  });

  it('un item congelado no fija contador ni recalcula', async () => {
    const r = repo();
    const rc = recalc();
    const uc = new SetCompletionCountUseCase(
      r as never,
      planCongelado() as never,
      rc as never,
      coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never,
    );

    await expect(uc.execute('u1', 'i1', '2026-07-19', 2)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(r.setCount).not.toHaveBeenCalled();
    expect(rc.execute).not.toHaveBeenCalled();
  });

  it('pasa el fin del cronómetro al repositorio', async () => {
    const r = repo();
    const rc = recalc();
    const uc = new SetCompletionCountUseCase(
      r as never,
      planLibre() as never,
      rc as never,
      coinsMock() as never, chestsMock() as never, inventoryMock() as never, { syncUser: jest.fn() } as never,
    );
    const ends = new Date('2026-09-10T12:30:00.000Z');

    await uc.execute('u1', 'i1', '2026-09-10', 0, ends);

    expect(r.setCount).toHaveBeenCalledWith('u1', 'i1', '2026-09-10', 0, ends);
  });
});

describe('FinalizeExpiredTimersUseCase', () => {
  it('recalcula puntos solo si cerró alguna sesión', async () => {
    const r = repo();
    r.finalizeExpiredTimers.mockResolvedValue(1);
    const rc = recalc();
    const uc = new FinalizeExpiredTimersUseCase(r as never, rc as never);

    await expect(uc.execute('u1')).resolves.toBe(1);
    expect(rc.execute).toHaveBeenCalledWith('u1');
  });

  it('no toca los puntos si no había cronómetros vencidos', async () => {
    const r = repo();
    const rc = recalc();
    const uc = new FinalizeExpiredTimersUseCase(r as never, rc as never);

    await expect(uc.execute('u1')).resolves.toBe(0);
    expect(rc.execute).not.toHaveBeenCalled();
  });
});
