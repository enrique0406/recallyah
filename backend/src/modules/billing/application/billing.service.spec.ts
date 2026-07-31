import { BillingService } from './billing.service';
import { grantsPro, type StoreSubscription } from '../domain/subscription.types';

// Verificación de compras y ciclo de vida de la suscripción.
//
// Los dos errores que cuestan plata, y que estos tests existen para atrapar:
//   · dar Pro sin cobrar  → alguien reenvía un recibo viejo, o cancela y sigue Pro;
//   · quitar Pro a quien pagó → confundir "canceló" con "se venció", o dejar que el
//     cron de expiración le apague el Pro a una cuenta regalada.

const HOY = new Date('2026-07-13T12:00:00Z');
const MANANA = new Date('2026-08-13T12:00:00Z');
const AYER = new Date('2026-07-12T12:00:00Z');

const sub = (over: Partial<StoreSubscription> = {}): StoreSubscription => ({
  platform: 'google',
  productId: 'pro_monthly',
  transactionId: 'tx-1',
  purchaseToken: 'token-1',
  status: 'active',
  expiresAt: MANANA,
  autoRenewing: true,
  ...over,
});

function armar(opts: {
  proSource?: string | null;
  subs?: { status: string; expiresAt: Date | null }[];
  storeSub?: StoreSubscription;
}) {
  const usuario = { isPro: false as boolean, proSource: opts.proSource ?? null };

  const prisma = {
    subscription: {
      upsert: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue(opts.subs ?? []),
      findFirst: jest.fn().mockResolvedValue({ userId: 'u1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({ proSource: usuario.proSource }),
      update: jest.fn(({ data }: { data: { isPro: boolean; proSource: string | null } }) => {
        usuario.isPro = data.isPro;
        usuario.proSource = data.proSource;
        return Promise.resolve(usuario);
      }),
    },
  };

  const google = { verify: jest.fn().mockResolvedValue(opts.storeSub ?? sub()) };
  const apple = { verify: jest.fn().mockResolvedValue(opts.storeSub ?? sub({ platform: 'apple' })) };
  const plan = { syncPlan: jest.fn().mockResolvedValue(undefined) };

  const service = new BillingService(
    prisma as never,
    google as never,
    apple as never,
    plan as never,
  );
  return { service, prisma, google, apple, plan, usuario };
}

beforeAll(() => {
  jest.useFakeTimers().setSystemTime(HOY);
});
afterAll(() => {
  jest.useRealTimers();
});

describe('grantsPro — quién tiene derecho a Pro', () => {
  it('activa y en gracia: SÍ (en gracia el cobro falló, pero la tienda reintenta)', () => {
    expect(grantsPro('active', MANANA)).toBe(true);
    expect(grantsPro('grace_period', AYER)).toBe(true);
  });

  it('CANCELADA pero todavía vigente: SÍ — ya pagó ese período', () => {
    // El error clásico: tratar "canceló" como "se venció" y sacarle el Pro a alguien
    // que pagó el mes completo.
    expect(grantsPro('canceled', MANANA)).toBe(true);
  });

  it('cancelada y ya vencida: NO', () => {
    expect(grantsPro('canceled', AYER)).toBe(false);
  });

  it('expirada o reembolsada: NO (el reembolso corta al toque)', () => {
    expect(grantsPro('expired', MANANA)).toBe(false);
    expect(grantsPro('refunded', MANANA)).toBe(false);
  });
});

describe('BillingService — verificación de la compra', () => {
  it('le pregunta a la TIENDA y solo entonces da Pro', async () => {
    const { service, google, prisma, usuario } = armar({ subs: [{ status: 'active', expiresAt: MANANA }] });

    const res = await service.verifyPurchase('u1', 'google', 'token-1');

    expect(google.verify).toHaveBeenCalledWith('token-1'); // NO confía en el cliente
    expect(res.isPro).toBe(true);
    expect(usuario.isPro).toBe(true);
    expect(usuario.proSource).toBe('purchase');
    expect(prisma.subscription.upsert).toHaveBeenCalled();
  });

  it('es idempotente: el mismo recibo actualiza, no duplica (upsert por transactionId)', async () => {
    const { service, prisma } = armar({ subs: [{ status: 'active', expiresAt: MANANA }] });

    await service.verifyPurchase('u1', 'google', 'token-1');
    await service.verifyPurchase('u1', 'google', 'token-1');

    for (const call of prisma.subscription.upsert.mock.calls) {
      expect((call[0] as { where: { transactionId: string } }).where).toEqual({
        transactionId: 'tx-1',
      });
    }
  });

  it('una compra que la tienda dice EXPIRADA no da Pro', async () => {
    const { service, usuario } = armar({
      storeSub: sub({ status: 'expired', expiresAt: AYER }),
      subs: [{ status: 'expired', expiresAt: AYER }],
    });

    const res = await service.verifyPurchase('u1', 'google', 'token-viejo');

    expect(res.isPro).toBe(false);
    expect(usuario.isPro).toBe(false);
  });

  it('un reembolso saca el Pro aunque la fecha de vencimiento sea futura', async () => {
    const { service, usuario } = armar({
      storeSub: sub({ status: 'refunded', expiresAt: MANANA }),
      subs: [{ status: 'refunded', expiresAt: MANANA }],
    });

    await service.verifyPurchase('u1', 'google', 'token-1');

    expect(usuario.isPro).toBe(false);
  });

  it('sincroniza el plan (congelar/descongelar) al cambiar el estado', async () => {
    const { service, plan } = armar({ subs: [{ status: 'active', expiresAt: MANANA }] });
    await service.verifyPurchase('u1', 'google', 'token-1');
    expect(plan.syncPlan).toHaveBeenCalledWith('u1');
  });
});

describe('BillingService — ciclo de vida', () => {
  it('quien cancela sigue Pro hasta que vence, y deja de serlo después', async () => {
    const vigente = armar({ subs: [{ status: 'canceled', expiresAt: MANANA }] });
    await vigente.service.refreshUserPlan('u1');
    expect(vigente.usuario.isPro).toBe(true);

    const vencida = armar({ subs: [{ status: 'canceled', expiresAt: AYER }] });
    await vencida.service.refreshUserPlan('u1');
    expect(vencida.usuario.isPro).toBe(false);
  });

  it('NO le toca el Pro a una cuenta REGALADA sin Subscription (proSource=grant, scripts/grant-pro.ts)', async () => {
    // Sin esta excepción, el cron de expiración les apagaría el Pro a las cuentas de
    // prueba y a la del revisor de Apple — que no tienen suscripción que renovar.
    const { service, prisma, usuario } = armar({ proSource: 'grant', subs: [] });

    await service.refreshUserPlan('u1');

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(usuario.proSource).toBe('grant');
  });

  it('un Pro manual (backoffice admin) SÍ vence: expira como cualquier suscripción', async () => {
    // A diferencia del caso de arriba, un grant del backoffice deja una Subscription
    // con source='manual'. Esa fila participa del cálculo igual que una de apple/
    // google: si venció, el cron le apaga el Pro.
    const { service, usuario } = armar({
      proSource: 'grant',
      subs: [{ status: 'active', expiresAt: MANANA, source: 'manual' } as never],
    });
    await service.refreshUserPlan('u1');
    expect(usuario.isPro).toBe(true);

    const vencido = armar({
      proSource: 'grant',
      subs: [{ status: 'expired', expiresAt: AYER, source: 'manual' } as never],
    });
    await vencido.service.refreshUserPlan('u1');
    expect(vencido.usuario.isPro).toBe(false);
    expect(vencido.usuario.proSource).toBe(null);
  });

  it('el barrido diario expira las vencidas y recalcula el plan', async () => {
    const { service, prisma } = armar({ subs: [{ status: 'expired', expiresAt: AYER }] });
    prisma.subscription.findMany = jest
      .fn()
      .mockResolvedValueOnce([{ id: 's1', userId: 'u1' }]) // las vencidas del barrido
      .mockResolvedValue([{ status: 'expired', expiresAt: AYER }]); // las del refresh

    const n = await service.expireStale();

    expect(n).toBe(1);
    expect(prisma.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'expired' } }),
    );
  });

  it('sin suscripciones vencidas, el barrido no toca nada', async () => {
    const { service, prisma } = armar({});
    prisma.subscription.findMany = jest.fn().mockResolvedValue([]);

    const n = await service.expireStale();

    expect(n).toBe(0);
    expect(prisma.subscription.updateMany).not.toHaveBeenCalled();
  });
});
