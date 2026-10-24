import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GymGuard } from './gym.guard';

// Aislamiento entre gimnasios: el personal del gym A no entra al gym B.
const STAFF = [
  { id: 's-a', name: 'A', gymId: 'A', email: 'a@x.com', role: 'OWNER', removedAt: null, gym: { name: 'Gym A', ownerEmail: null, timezone: 'America/Costa_Rica', disabledAt: null, reminderDays: 7 } },
  { id: 's-b', name: 'B', gymId: 'B', email: 'b@x.com', role: 'OWNER', removedAt: null, gym: { name: 'Gym B', ownerEmail: null, timezone: 'America/Costa_Rica', disabledAt: null, reminderDays: 7 } },
  { id: 's-ex', name: 'Ex', gymId: 'A', email: 'ex@x.com', role: 'MANAGER', removedAt: new Date(), gym: { name: 'Gym A', ownerEmail: null, timezone: 'America/Costa_Rica', disabledAt: null, reminderDays: 7 } },
];

const prisma = {
  gymStaff: {
    findUnique: jest.fn(({ where }: { where: { gymId_email: { gymId: string; email: string } } }) =>
      Promise.resolve(STAFF.find((s) => s.gymId === where.gymId_email.gymId && s.email === where.gymId_email.email) ?? null),
    ),
  },
  // registrarSesion (fire-and-forget, dentro de try/catch): no afecta el resultado de canActivate.
  gymLoginEvent: {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
  },
};

const email = { sendGymLoginAlert: jest.fn().mockResolvedValue(undefined) };

const guard = new GymGuard(new Reflector(), prisma as never, email as never);

function ctx(email: string, gymId: string) {
  const req = { user: { email }, headers: { 'x-gym-id': gymId } };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as never;
}

describe('GymGuard', () => {
  it('deja pasar al personal de su propio gym', async () => {
    await expect(guard.canActivate(ctx('a@x.com', 'A'))).resolves.toBe(true);
  });

  it('403 si el personal del gym A pide datos del gym B', async () => {
    await expect(guard.canActivate(ctx('a@x.com', 'B'))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('403 si el gym no existe (mismo error, no revela qué gyms hay)', async () => {
    await expect(guard.canActivate(ctx('a@x.com', 'ZZZ'))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('403 si el personal fue desactivado', async () => {
    await expect(guard.canActivate(ctx('ex@x.com', 'A'))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
