import { Currency, Prisma } from '@prisma/client';
import { BillingService } from './billing.service';
import { RevenueCatWebhookService } from './revenuecat-webhook.service';
import type { RevenueCatWebhookBody } from '../domain/revenuecat-event.types';

// Webhook de RevenueCat → DB. Los tests cubren lo que cuesta plata si falla:
//   · dar/quitar Pro cuando NO corresponde;
//   · acreditar (o revertir) gcoin de más, o dos veces;
//   · reprocesar un evento reenviado por RevenueCat.

const HOY = new Date('2026-09-06T12:00:00Z');
const MANANA = new Date('2026-10-06T12:00:00Z');
const AYER = new Date('2026-09-05T12:00:00Z');

function p2002(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function armar(
  opts: {
    duplicado?: boolean;
    usuarioExiste?: boolean; // default true (solo existe el id 'u1')
    proSource?: string | null;
    subsDespues?: { status: string; expiresAt: Date | null; source?: string }[];
    creditApplied?: boolean; // default true
    // entryDelta('purchase:<tx>') — monto acreditado en la compra original.
    // null (default) = no hay compra previa.
    compraDelta?: number | null;
    // entryDelta('refund:<tx>') — monto (negativo) del reembolso previo.
    // null (default) = no hubo reembolso.
    refundDelta?: number | null;
    billingThrows?: boolean;
  } = {},
) {
  const estado = { isPro: false as boolean, proSource: opts.proSource ?? null };

  const prisma = {
    webhookEvent: {
      create: opts.duplicado
        ? jest.fn().mockRejectedValue(p2002())
        : jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
    },
    user: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
        if (opts.usuarioExiste === false) return Promise.resolve(null);
        if (where.id !== 'u1') return Promise.resolve(null);
        return Promise.resolve({ id: 'u1', proSource: estado.proSource });
      }),
      update: jest.fn(({ data }: { data: { isPro: boolean; proSource: string | null } }) => {
        estado.isPro = data.isPro;
        estado.proSource = data.proSource;
        return Promise.resolve(estado);
      }),
    },
    subscription: {
      upsert: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue(opts.subsDespues ?? []),
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };

  const plan = { syncPlan: jest.fn().mockResolvedValue(undefined) };
  const google = { verify: jest.fn() };
  const apple = { verify: jest.fn() };
  const billing = new BillingService(
    prisma as never,
    google as never,
    apple as never,
    plan as never,
  );
  if (opts.billingThrows) {
    jest.spyOn(billing, 'applySubscription').mockRejectedValue(new Error('boom'));
  }

  const coins = {
    credit: jest.fn().mockResolvedValue({
      applied: opts.creditApplied ?? true,
      balances: { geckcoin: 0, gcoin: 500 },
    }),
    hasEntry: jest.fn().mockResolvedValue(false),
    entryDelta: jest.fn((_u: string, key: string) => {
      if (key.startsWith('purchase:')) return Promise.resolve(opts.compraDelta ?? null);
      if (key.startsWith('refund:')) return Promise.resolve(opts.refundDelta ?? null);
      return Promise.resolve(null);
    }),
    balances: jest.fn(),
  };

  const service = new RevenueCatWebhookService(prisma as never, billing, coins as never);
  return { service, prisma, billing, coins, plan, estado };
}

const body = (event: Record<string, unknown>): RevenueCatWebhookBody => ({
  api_version: '1.0',
  event: event as never,
});

beforeAll(() => {
  jest.useFakeTimers().setSystemTime(HOY);
});
afterAll(() => {
  jest.useRealTimers();
});

describe('RevenueCatWebhookService — dedupe por event.id', () => {
  it('webhook válido: registra el evento y despacha', async () => {
    const { service, prisma, billing } = armar({
      subsDespues: [{ status: 'active', expiresAt: MANANA }],
    });
    const spy = jest.spyOn(billing, 'applySubscription');

    await service.handle(
      body({
        id: 'evt-1',
        type: 'INITIAL_PURCHASE',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        product_id: 'com.recallyah.pro',
        store: 'APP_STORE',
        environment: 'PRODUCTION',
        transaction_id: 'tx-1',
        original_transaction_id: 'otx-1',
        expiration_at_ms: MANANA.getTime(),
      }),
    );

    expect(prisma.webhookEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id: 'evt-1',
        provider: 'revenuecat',
        type: 'INITIAL_PURCHASE',
        appUserId: 'u1',
        store: 'APP_STORE',
        environment: 'PRODUCTION',
        productId: 'com.recallyah.pro',
        transactionId: 'tx-1',
        originalTransactionId: 'otx-1',
        entitlementIds: ['pro'],
        expiresAt: MANANA,
      }),
    });
    expect(spy).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        platform: 'apple',
        productId: 'com.recallyah.pro',
        transactionId: 'tx-1',
        purchaseToken: 'otx-1',
        status: 'active',
        expiresAt: MANANA,
        autoRenewing: true,
      }),
    );
    // La fila de auditoría se enriquece con el usuario resuelto.
    expect(prisma.webhookEvent.update).toHaveBeenCalledWith({
      where: { id: 'evt-1' },
      data: { userId: 'u1' },
    });
  });

  it('evento duplicado (create choca P2002) → NO ejecuta la lógica', async () => {
    const { service, billing, coins } = armar({ duplicado: true });
    const spy = jest.spyOn(billing, 'applySubscription');

    await service.handle(
      body({
        id: 'evt-1',
        type: 'INITIAL_PURCHASE',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 't',
      }),
    );

    expect(spy).not.toHaveBeenCalled();
    expect(coins.credit).not.toHaveBeenCalled();
  });

  it('mismo event.id dos veces → la lógica corre UNA sola vez', async () => {
    const { service, coins, prisma } = armar();
    const ev = {
      id: 'g-same',
      type: 'NON_RENEWING_PURCHASE',
      app_user_id: 'u1',
      product_id: 'com.recallyah.gcoins.330',
      store: 'APP_STORE',
      transaction_id: 'tx',
    };
    await service.handle(body(ev));
    prisma.webhookEvent.create.mockRejectedValueOnce(p2002());
    await service.handle(body(ev));

    expect(coins.credit).toHaveBeenCalledTimes(1);
  });

  it('si la lógica falla DESPUÉS de marcar el evento → borra la marca y propaga', async () => {
    const { service, prisma } = armar({ billingThrows: true });

    await expect(
      service.handle(
        body({
          id: 'boom',
          type: 'INITIAL_PURCHASE',
          app_user_id: 'u1',
          entitlement_ids: ['pro'],
          store: 'APP_STORE',
          transaction_id: 't',
        }),
      ),
    ).rejects.toThrow('boom');

    expect(prisma.webhookEvent.delete).toHaveBeenCalledWith({ where: { id: 'boom' } });
  });

  it('body sin event.id/type → no hace nada, no lanza', async () => {
    const { service, prisma } = armar();
    await service.handle(undefined);
    await service.handle({ event: {} } as never);
    expect(prisma.webhookEvent.create).not.toHaveBeenCalled();
  });
});

describe('RevenueCatWebhookService — resolución de usuario', () => {
  it('resuelve por app_user_id contra User.id', async () => {
    const { service, prisma } = armar({ subsDespues: [{ status: 'active', expiresAt: MANANA }] });
    await service.handle(
      body({
        id: 'e2',
        type: 'RENEWAL',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'PLAY_STORE',
        transaction_id: 't',
        expiration_at_ms: MANANA.getTime(),
      }),
    );
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'u1' },
      select: { id: true },
    });
  });

  it('cae a aliases si app_user_id es anónimo / no resuelve', async () => {
    const { service, prisma } = armar({ subsDespues: [{ status: 'active', expiresAt: MANANA }] });
    await service.handle(
      body({
        id: 'e3',
        type: 'RENEWAL',
        app_user_id: '$RCAnonymousID:xxx',
        aliases: ['fantasma', 'u1'],
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 't',
        expiration_at_ms: MANANA.getTime(),
      }),
    );
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'fantasma' },
      select: { id: true },
    });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'u1' },
      select: { id: true },
    });
  });

  it('usuario no encontrado → registra el evento pero NO toca billing ni coins, no lanza', async () => {
    const { service, billing, coins, prisma } = armar({ usuarioExiste: false });
    const spy = jest.spyOn(billing, 'applySubscription');

    await expect(
      service.handle(
        body({
          id: 'e',
          type: 'INITIAL_PURCHASE',
          app_user_id: 'nadie',
          entitlement_ids: ['pro'],
          store: 'APP_STORE',
          transaction_id: 't',
        }),
      ),
    ).resolves.toBeUndefined();

    expect(prisma.webhookEvent.create).toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
    expect(coins.credit).not.toHaveBeenCalled();
  });
});

describe('RevenueCatWebhookService — Pro (entitlement "pro")', () => {
  it('INITIAL_PURCHASE activo → User.isPro=true, proSource="purchase"', async () => {
    const { service, estado } = armar({ subsDespues: [{ status: 'active', expiresAt: MANANA }] });
    await service.handle(
      body({
        id: 'p1',
        type: 'INITIAL_PURCHASE',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        product_id: 'com.recallyah.pro',
        store: 'APP_STORE',
        transaction_id: 'tx',
        expiration_at_ms: MANANA.getTime(),
      }),
    );
    expect(estado.isPro).toBe(true);
    expect(estado.proSource).toBe('purchase');
  });

  it('EXPIRATION → User.isPro=false', async () => {
    const { service, estado } = armar({
      proSource: 'purchase',
      subsDespues: [{ status: 'expired', expiresAt: AYER }],
    });
    estado.isPro = true;
    await service.handle(
      body({
        id: 'p2',
        type: 'EXPIRATION',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 'tx',
        expiration_at_ms: AYER.getTime(),
      }),
    );
    expect(estado.isPro).toBe(false);
    expect(estado.proSource).toBe(null);
  });

  it('refund de Pro (CANCELLATION + CUSTOMER_SUPPORT) → refunded → isPro=false aunque expiresAt sea futuro', async () => {
    const { service, estado } = armar({
      proSource: 'purchase',
      subsDespues: [{ status: 'refunded', expiresAt: MANANA }],
    });
    estado.isPro = true;
    await service.handle(
      body({
        id: 'p3',
        type: 'CANCELLATION',
        cancel_reason: 'CUSTOMER_SUPPORT',
        price: -4.99,
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 'tx',
        expiration_at_ms: MANANA.getTime(),
      }),
    );
    expect(estado.isPro).toBe(false);
  });

  it('CANCELLATION voluntario (sin cancel_reason de refund) → canceled → SIGUE Pro hasta expiresAt', async () => {
    const { service, billing } = armar();
    const spy = jest.spyOn(billing, 'applySubscription');
    await service.handle(
      body({
        id: 'p3b',
        type: 'CANCELLATION',
        cancel_reason: 'UNSUBSCRIBE',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 'tx',
        expiration_at_ms: MANANA.getTime(),
      }),
    );
    expect(spy).toHaveBeenCalledWith('u1', expect.objectContaining({ status: 'canceled' }));
  });

  it('REFUND_REVERSED de Pro → active (se restaura el acceso)', async () => {
    const { service, billing } = armar({
      subsDespues: [{ status: 'active', expiresAt: MANANA }],
    });
    const spy = jest.spyOn(billing, 'applySubscription');
    await service.handle(
      body({
        id: 'p3c',
        type: 'REFUND_REVERSED',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 'tx',
        expiration_at_ms: MANANA.getTime(),
      }),
    );
    expect(spy).toHaveBeenCalledWith('u1', expect.objectContaining({ status: 'active' }));
  });

  it('BILLING_ISSUE → grace_period → SIGUE siendo Pro', async () => {
    const { service, billing } = armar();
    const spy = jest.spyOn(billing, 'applySubscription');
    await service.handle(
      body({
        id: 'p4',
        type: 'BILLING_ISSUE',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 'tx',
      }),
    );
    expect(spy).toHaveBeenCalledWith('u1', expect.objectContaining({ status: 'grace_period' }));
  });

  it('no le toca el Pro a una cuenta regalada sin Subscription (proSource="grant")', async () => {
    const { service, prisma, estado } = armar({ proSource: 'grant', subsDespues: [] });
    await service.handle(
      body({
        id: 'p5',
        type: 'EXPIRATION',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'APP_STORE',
        transaction_id: 'tx',
      }),
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(estado.proSource).toBe('grant');
  });

  it('evento de suscripción SIN entitlement "pro" → ignorado', async () => {
    const { service, billing } = armar();
    const spy = jest.spyOn(billing, 'applySubscription');
    await service.handle(
      body({
        id: 'np',
        type: 'RENEWAL',
        app_user_id: 'u1',
        entitlement_ids: ['otro'],
        store: 'APP_STORE',
        transaction_id: 't',
      }),
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it('store no soportado (STRIPE/PROMOTIONAL) → no aplica nada', async () => {
    const { service, billing } = armar();
    const spy = jest.spyOn(billing, 'applySubscription');
    await service.handle(
      body({
        id: 'st',
        type: 'INITIAL_PURCHASE',
        app_user_id: 'u1',
        entitlement_ids: ['pro'],
        store: 'STRIPE',
        transaction_id: 't',
      }),
    );
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('RevenueCatWebhookService — GCoins (NON_RENEWING_PURCHASE)', () => {
  it.each([
    ['com.recallyah.gcoins.100', 100],
    ['com.recallyah.gcoins.330', 330],
    ['com.recallyah.gcoins.600', 600],
  ] as const)('%s → credita +%d gcoin (clave purchase:<tx>)', async (productId, monto) => {
    const { service, coins } = armar();
    await service.handle(
      body({
        id: `g-${monto}`,
        type: 'NON_RENEWING_PURCHASE',
        app_user_id: 'u1',
        product_id: productId,
        store: 'APP_STORE',
        environment: 'PRODUCTION',
        transaction_id: `tx-${monto}`,
      }),
    );
    expect(coins.credit).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        currency: Currency.gcoin,
        delta: monto,
        reason: 'gcoin_iap',
        idempotencyKey: `purchase:tx-${monto}`,
      }),
    );
  });

  it('product_id desconocido → NO credita', async () => {
    const { service, coins } = armar();
    await service.handle(
      body({
        id: 'g-x',
        type: 'NON_RENEWING_PURCHASE',
        app_user_id: 'u1',
        product_id: 'com.recallyah.gcoins.999',
        store: 'APP_STORE',
        transaction_id: 'tx',
      }),
    );
    expect(coins.credit).not.toHaveBeenCalled();
  });

  it('dos eventos DISTINTOS, mismo transaction_id → misma idempotencyKey (el ledger no duplica)', async () => {
    const { service, coins } = armar({ creditApplied: false });
    const ev = {
      type: 'NON_RENEWING_PURCHASE',
      app_user_id: 'u1',
      product_id: 'com.recallyah.gcoins.100',
      store: 'APP_STORE',
      transaction_id: 'tx-dup',
    };
    await service.handle(body({ ...ev, id: 'g-a' }));
    await service.handle(body({ ...ev, id: 'g-b' }));

    expect(coins.credit).toHaveBeenCalledTimes(2);
    for (const call of coins.credit.mock.calls) {
      expect((call[0] as { idempotencyKey: string }).idempotencyKey).toBe('purchase:tx-dup');
    }
  });
});

describe('RevenueCatWebhookService — refund de GCoins (CANCELLATION + CUSTOMER_SUPPORT)', () => {
  const refundEv = (extra: Record<string, unknown>) => ({
    type: 'CANCELLATION',
    cancel_reason: 'CUSTOMER_SUPPORT',
    ...extra,
  });

  it('compra previa acreditada → debita EXACTO lo acreditado, con clave refund:<tx>', async () => {
    // La compra original acreditó 330; el catálogo hoy da igual — se revierte 330.
    const { service, coins } = armar({ compraDelta: 330 });
    await service.handle(
      body(
        refundEv({
          id: 'r1',
          app_user_id: 'u1',
          product_id: 'com.recallyah.gcoins.330',
          store: 'PLAY_STORE',
          transaction_id: 'tx-r',
          price: -2.99,
        }),
      ),
    );
    expect(coins.entryDelta).toHaveBeenCalledWith('u1', 'purchase:tx-r');
    expect(coins.credit).toHaveBeenCalledWith(
      expect.objectContaining({
        delta: -330,
        reason: 'gcoin_refund',
        idempotencyKey: 'refund:tx-r',
      }),
    );
  });

  it('debita lo REALMENTE acreditado aunque difiera del catálogo actual', async () => {
    const { service, coins } = armar({ compraDelta: 300 }); // compró cuando el pack daba 300
    await service.handle(
      body(
        refundEv({
          id: 'r1b',
          app_user_id: 'u1',
          product_id: 'com.recallyah.gcoins.330',
          store: 'APP_STORE',
          transaction_id: 'tx-r2',
        }),
      ),
    );
    expect(coins.credit).toHaveBeenCalledWith(
      expect.objectContaining({ delta: -300, idempotencyKey: 'refund:tx-r2' }),
    );
  });

  it('SIN compra previa acreditada → NO debita', async () => {
    const { service, coins } = armar({ compraDelta: null });
    await service.handle(
      body(
        refundEv({
          id: 'r2',
          app_user_id: 'u1',
          product_id: 'com.recallyah.gcoins.100',
          store: 'APP_STORE',
          transaction_id: 'tx-x',
        }),
      ),
    );
    expect(coins.credit).not.toHaveBeenCalled();
  });

  it('refund reenviado → no doble débito (clave refund:<tx> idempotente + dedupe por event.id)', async () => {
    const { service, coins, prisma } = armar({ compraDelta: 100, creditApplied: false });
    const ev = refundEv({
      id: 'r3',
      app_user_id: 'u1',
      product_id: 'com.recallyah.gcoins.100',
      store: 'APP_STORE',
      transaction_id: 'tx-y',
    });
    await service.handle(body(ev));
    prisma.webhookEvent.create.mockRejectedValueOnce(p2002());
    await service.handle(body(ev));

    expect(coins.credit).toHaveBeenCalledTimes(1);
    expect((coins.credit.mock.calls[0][0] as { delta: number }).delta).toBe(-100);
  });
});

describe('RevenueCatWebhookService — REFUND_REVERSED de GCoins', () => {
  it('había un reembolso → re-acredita EXACTO lo que se debitó (clave refund_reversed:<tx>)', async () => {
    const { service, coins } = armar({ refundDelta: -330 });
    await service.handle(
      body({
        id: 'rr1',
        type: 'REFUND_REVERSED',
        app_user_id: 'u1',
        product_id: 'com.recallyah.gcoins.330',
        store: 'APP_STORE',
        transaction_id: 'tx-rr',
      }),
    );
    expect(coins.entryDelta).toHaveBeenCalledWith('u1', 'refund:tx-rr');
    expect(coins.credit).toHaveBeenCalledWith(
      expect.objectContaining({
        delta: 330,
        reason: 'gcoin_refund_reversed',
        idempotencyKey: 'refund_reversed:tx-rr',
      }),
    );
  });

  it('sin reembolso previo → no hace nada', async () => {
    const { service, coins } = armar({ refundDelta: null });
    await service.handle(
      body({
        id: 'rr2',
        type: 'REFUND_REVERSED',
        app_user_id: 'u1',
        product_id: 'com.recallyah.gcoins.100',
        store: 'APP_STORE',
        transaction_id: 'tx-rr2',
      }),
    );
    expect(coins.credit).not.toHaveBeenCalled();
  });
});

describe('RevenueCatWebhookService — SANDBOX y TEST', () => {
  it('evento SANDBOX en producción → SÍ acredita (TestFlight / Apple Sandbox)', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const { service, coins } = armar();
      await service.handle(
        body({
          id: 'sb',
          type: 'NON_RENEWING_PURCHASE',
          app_user_id: 'u1',
          product_id: 'com.recallyah.gcoins.100',
          store: 'APP_STORE',
          environment: 'SANDBOX',
          transaction_id: 't-sandbox',
        }),
      );
      expect(coins.credit).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u1',
          delta: 100,
          idempotencyKey: 'purchase:t-sandbox',
        }),
      );
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('evento SANDBOX fuera de producción → SÍ se procesa (para testear en dev/TestFlight)', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    try {
      const { service, coins } = armar();
      await service.handle(
        body({
          id: 'sb2',
          type: 'NON_RENEWING_PURCHASE',
          app_user_id: 'u1',
          product_id: 'com.recallyah.gcoins.100',
          store: 'APP_STORE',
          environment: 'SANDBOX',
          transaction_id: 't',
        }),
      );
      expect(coins.credit).toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('evento TEST de RevenueCat → se registra, no aplica nada, no lanza', async () => {
    const { service, billing, coins } = armar();
    const spy = jest.spyOn(billing, 'applySubscription');
    await service.handle(body({ id: 'test-1', type: 'TEST' }));
    expect(spy).not.toHaveBeenCalled();
    expect(coins.credit).not.toHaveBeenCalled();
  });
});
