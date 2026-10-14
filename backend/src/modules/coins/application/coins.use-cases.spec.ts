// Acá se mueve saldo. Los errores que más caro salen:
//   1. Acreditar dos veces (el usuario cobra el mismo día dos veces).
//   2. Ofrecer días viejos: la regla es SOLO el último día con actividad. Si tras
//      cobrarlo el sistema ofreciera el anterior, estaría acumulando por la puerta
//      de atrás — justo lo que la regla de producto descarta.
//   3. Cobrar el día EN CURSO. El día tiene que estar cerrado: si no, el usuario
//      cobra a mediodía por lo que lleva hecho y pierde el resto de la tarde.
//   4. Usar el día del SERVIDOR en vez del LOCAL del usuario.
//   5. Acreditar gcoin, que se compra con plata real.
//   6. Que el x2 del anuncio funcione con la bandera apagada = regalar monedas.
import {
  ClaimAdRewardUseCase,
  ClaimDailyUseCase,
  DoubleWithAdUseCase,
  GetCoinsUseCase,
  adKey,
  adRewardKey,
  dailyKey,
} from './coins.use-cases';
import type { ItemEntity } from '../../items/domain/item.entity';

const fakeRepo = () => {
  const claves = new Set<string>();
  const saldo = { geckcoin: 0, gcoin: 0 };
  const movimientos: { currency: string; delta: number; key: string; reason: string }[] = [];
  return {
    movimientos,
    balances: jest.fn().mockImplementation(() => Promise.resolve({ ...saldo })),
    hasEntry: jest.fn((_u: string, k: string) => Promise.resolve(claves.has(k))),
    credit: jest.fn(
      (i: { currency: string; delta: number; idempotencyKey: string; reason: string }) => {
        if (claves.has(i.idempotencyKey)) {
          return Promise.resolve({ applied: false, balances: { ...saldo } });
        }
        claves.add(i.idempotencyKey);
        saldo[i.currency as 'geckcoin' | 'gcoin'] += i.delta;
        movimientos.push({
          currency: i.currency,
          delta: i.delta,
          key: i.idempotencyKey,
          reason: i.reason,
        });
        return Promise.resolve({ applied: true, balances: { ...saldo } });
      },
    ),
  };
};

const item = (id: string): ItemEntity => ({
  id,
  userId: 'u1',
  text: id,
  startTime: null,
  endTime: null,
  reminderTime: null,
  date: null,
  days: null,
  tag: null,
  isHabit: false,
  order: 0,
  archived: false,
  frozen: false,
  createdAt: new Date('2026-01-01'),
  target: null,
  repDurationMin: null,
  tags: [],
});

const armar = (opts: {
  timezone?: string;
  items: ItemEntity[];
  completions: { itemId: string; day: string; count?: number }[];
  ads?: boolean;
}) => {
  const repo = fakeRepo();
  const prisma = {
    user: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: opts.timezone ?? 'America/Costa_Rica' }),
    },
  };
  const config = { get: jest.fn(() => (opts.ads ? 'true' : 'false')) };
  const get = new GetCoinsUseCase(
    repo as never,
    prisma as never,
    { execute: jest.fn().mockResolvedValue(opts.items) } as never,
    { execute: jest.fn().mockResolvedValue(opts.completions) } as never,
    config as never,
  );
  return {
    repo,
    get,
    claim: new ClaimDailyUseCase(repo as never, get),
    ad: new DoubleWithAdUseCase(repo as never, get),
    adReward: new ClaimAdRewardUseCase(repo as never, get),
  };
};

// Hoy = 2026-07-20 (lunes) a las 15:00 en Costa Rica.
const ahora = () => jest.useFakeTimers().setSystemTime(new Date('2026-07-20T21:00:00Z'));
const AYER = '2026-07-19';
const ANTEAYER = '2026-07-18';
const HOY = '2026-07-20';

afterEach(() => jest.useRealTimers());

describe('se cobra AYER y solo ayer', () => {
  it('el día ofrecido es siempre ayer', async () => {
    ahora();
    const { get } = armar({
      items: [item('a')],
      completions: [
        { itemId: 'a', day: ANTEAYER },
        { itemId: 'a', day: AYER },
      ],
    });

    expect((await get.execute('u1')).pending.day).toBe(AYER);
  });

  it('tras cobrar ayer NO ofrece anteayer: los pendientes no se acumulan', async () => {
    ahora();
    const { get, claim } = armar({
      items: [item('a')],
      completions: [
        { itemId: 'a', day: ANTEAYER },
        { itemId: 'a', day: AYER },
      ],
    });

    await claim.execute('u1');
    const { pending } = await get.execute('u1');

    expect(pending.day).toBe(AYER);
    expect(pending.cobrado).toBe(true);
    expect(pending.cobrable).toBe(0);
  });

  // La regla del usuario: "si completás el martes, tenés que entrar el miércoles a
  // recibirlas". Entrar el jueves NO recupera lo del martes.
  it('lo de anteayer NO se puede cobrar hoy, aunque nunca se haya cobrado', async () => {
    ahora();
    const { repo, get, claim } = armar({
      items: [item('a'), item('b')],
      completions: [
        { itemId: 'a', day: ANTEAYER },
        { itemId: 'b', day: ANTEAYER },
      ],
    });

    const { pending } = await get.execute('u1');
    await claim.execute('u1');

    // Ayer no hubo nada hecho → 0 cobrable. Lo de anteayer se perdió.
    expect(pending.day).toBe(AYER);
    expect(pending.cumplidos).toBe(0);
    expect(repo.credit).not.toHaveBeenCalled();
  });

  it('actividad de hace una semana ya no se cobra', async () => {
    ahora();
    const { repo, claim } = armar({
      items: [item('a')],
      completions: [{ itemId: 'a', day: '2026-07-13' }],
    });

    await claim.execute('u1');

    expect(repo.credit).not.toHaveBeenCalled();
  });

  it('sin nada programado ayer no hay tarjeta', async () => {
    ahora();
    // El único item es un evento con fecha fija de OTRO día.
    const evento = { ...item('e'), date: '2026-07-10' };
    const { get } = armar({ items: [evento], completions: [] });

    expect((await get.execute('u1')).pending.day).toBeNull();
  });

  it('un día programado pero FALLADO sí se muestra, en cero', async () => {
    ahora();
    const { get } = armar({ items: [item('a'), item('b')], completions: [] });

    const { pending } = await get.execute('u1');

    expect(pending.day).toBe(AYER);
    expect(pending.programados).toBe(2);
    expect(pending.cumplidos).toBe(0);
    expect(pending.cobrable).toBe(0);
  });
});

describe('el día EN CURSO nunca se cobra', () => {
  it('lo hecho hoy no aparece como cobrable', async () => {
    ahora();
    const { get, repo, claim } = armar({
      items: [item('a')],
      completions: [{ itemId: 'a', day: HOY }],
    });

    const { pending } = await get.execute('u1');
    await claim.execute('u1');

    // La tarjeta es la de AYER, que estaba programado pero sin cumplir. Lo de hoy
    // no cuenta para nada: se cobrará mañana, cuando el día esté cerrado.
    expect(pending.day).toBe(AYER);
    expect(pending.cumplidos).toBe(0);
    expect(pending.cobrable).toBe(0);
    expect(repo.credit).not.toHaveBeenCalled();
  });

  it('con actividad de hoy Y de ayer, ofrece la de AYER', async () => {
    ahora();
    const { get } = armar({
      items: [item('a')],
      completions: [
        { itemId: 'a', day: AYER },
        { itemId: 'a', day: HOY },
      ],
    });

    const { pending } = await get.execute('u1');

    expect(pending.day).toBe(AYER);
    expect(pending.cumplidos).toBe(1); // lo de ayer, no lo de hoy
  });
});

describe('el saldo SÍ se acumula día a día', () => {
  // Lo que no se acumula son los cobros PENDIENTES. El saldo crece siempre.
  it('cobrar dos días seguidos suma los dos', async () => {
    const items = [item('a'), item('b')];
    const comps = [
      { itemId: 'a', day: ANTEAYER },
      { itemId: 'b', day: ANTEAYER },
      { itemId: 'a', day: AYER },
      { itemId: 'b', day: AYER },
    ];

    // Día 1: el usuario entra "ayer" (o sea, con hoy = 2026-07-19) y cobra anteayer.
    jest.useFakeTimers().setSystemTime(new Date('2026-07-19T21:00:00Z'));
    const ctx = armar({ items, completions: comps });
    const primero = await ctx.claim.execute('u1');
    expect(primero.balances.geckcoin).toBe(5); // 2 de 2 → tramo 1-3 = 5

    // Día 2: entra hoy y cobra ayer. El saldo arrastra lo anterior.
    jest.useFakeTimers().setSystemTime(new Date('2026-07-20T21:00:00Z'));
    const segundo = await ctx.claim.execute('u1');
    expect(segundo.balances.geckcoin).toBe(10);
    expect(ctx.repo.movimientos.map((m) => m.key)).toEqual([
      dailyKey(ANTEAYER),
      dailyKey(AYER),
    ]);
  });
});

describe('idempotencia y moneda', () => {
  it('aceptar dos veces acredita UNA sola vez', async () => {
    ahora();
    const { repo, claim } = armar({
      items: [item('a'), item('b'), item('c')],
      completions: [
        { itemId: 'a', day: AYER },
        { itemId: 'b', day: AYER },
        { itemId: 'c', day: AYER },
      ],
    });

    const uno = await claim.execute('u1');
    const dos = await claim.execute('u1');

    expect(uno.balances.geckcoin).toBe(5); // 3 de 3 → tramo 1-3 = 5
    expect(dos.balances.geckcoin).toBe(5);
    expect(repo.movimientos).toHaveLength(1);
  });

  it('acredita geckcoin, NUNCA gcoin', async () => {
    ahora();
    const { repo, claim } = armar({
      items: [item('a')],
      completions: [{ itemId: 'a', day: AYER }],
    });

    const r = await claim.execute('u1');

    expect(repo.movimientos[0].currency).toBe('geckcoin');
    expect(r.balances.gcoin).toBe(0);
    expect(repo.movimientos.some((m) => m.currency === 'gcoin')).toBe(false);
  });
});

describe('el día es el LOCAL del usuario', () => {
  // 2026-07-20 03:00 UTC. En Costa Rica (UTC-6) son las 21:00 del 19: el último día
  // cerrado es el 18. En Tokio (UTC+9) son las 12:00 del 20: el cerrado es el 19.
  const INSTANTE = new Date('2026-07-20T03:00:00Z');
  const comps = [
    { itemId: 'a', day: '2026-07-18' },
    { itemId: 'a', day: '2026-07-19' },
  ];

  it('Costa Rica: todavía está en el 19, así que su último cerrado es el 18', async () => {
    jest.useFakeTimers().setSystemTime(INSTANTE);
    const { get } = armar({ timezone: 'America/Costa_Rica', items: [item('a')], completions: comps });

    expect((await get.execute('u1')).pending.day).toBe('2026-07-18');
  });

  it('Tokio: ya está en el 20, así que su último cerrado es el 19', async () => {
    jest.useFakeTimers().setSystemTime(INSTANTE);
    const { get } = armar({ timezone: 'Asia/Tokyo', items: [item('a')], completions: comps });

    expect((await get.execute('u1')).pending.day).toBe('2026-07-19');
  });
});

describe('x2 del anuncio', () => {
  const base = { items: [item('a'), item('b')], completions: [{ itemId: 'a', day: AYER }] };

  it('con la bandera APAGADA el endpoint no acredita nada', async () => {
    ahora();
    const { ad, repo, claim } = armar({ ...base, ads: false });
    await claim.execute('u1');
    const antes = repo.movimientos.length;

    await expect(ad.execute('u1')).rejects.toThrow();

    expect(repo.movimientos).toHaveLength(antes); // no se movió nada
  });

  it('con la bandera apagada tampoco se ofrece en el estado', async () => {
    ahora();
    const { get, claim } = armar({ ...base, ads: false });
    await claim.execute('u1');

    expect((await get.execute('u1')).pending.puedeDuplicar).toBe(false);
  });

  it('duplica lo cobrado, con su propia anotación en el libro', async () => {
    ahora();
    const { ad, repo, claim } = armar({ ...base, ads: true });

    const cobrado = await claim.execute('u1');
    const duplicado = await ad.execute('u1');

    // 2 programados, 1 cumplido → tramo 1-3 = 5, floor(5 * 1/2) = 2.
    expect(cobrado.balances.geckcoin).toBe(2);
    expect(duplicado.balances.geckcoin).toBe(4);
    // Dos movimientos, con claves y motivos distintos: se puede auditar por separado
    // lo ganado cumpliendo y lo ganado mirando un anuncio.
    expect(repo.movimientos.map((m) => m.key)).toEqual([dailyKey(AYER), adKey(AYER)]);
    expect(repo.movimientos.map((m) => m.reason)).toEqual(['daily_claim', 'ad_bonus']);
  });

  it('no se puede duplicar dos veces el mismo día', async () => {
    ahora();
    const { ad, repo, claim } = armar({ ...base, ads: true });
    await claim.execute('u1');

    await ad.execute('u1');
    await ad.execute('u1');

    expect(repo.movimientos.filter((m) => m.reason === 'ad_bonus')).toHaveLength(1);
  });

  it('no se puede duplicar sin haber aceptado primero', async () => {
    ahora();
    const { ad, repo } = armar({ ...base, ads: true });

    await expect(ad.execute('u1')).rejects.toThrow();

    expect(repo.credit).not.toHaveBeenCalled();
  });
});

describe('rewarded de la tienda (ad-reward)', () => {
  it('con la bandera APAGADA no acredita', async () => {
    ahora();
    const { adReward, repo } = armar({ items: [], completions: [], ads: false });
    await expect(adReward.execute('u1')).rejects.toThrow();
    expect(repo.credit).not.toHaveBeenCalled();
  });

  it('acredita 5 geckcoin en cada visionado, sin tope diario', async () => {
    ahora();
    const { adReward, repo } = armar({ items: [], completions: [], ads: true });

    const primero = await adReward.execute('u1', 'watch-aaaa');
    const segundo = await adReward.execute('u1', 'watch-bbbb');

    expect(primero.balances.geckcoin).toBe(5);
    expect(segundo.balances.geckcoin).toBe(10);
    expect(repo.movimientos.filter((m) => m.reason === 'ad_reward')).toHaveLength(2);
    expect(repo.movimientos[0].key).toBe(adRewardKey('watch-aaaa'));
    expect(repo.movimientos[1].key).toBe(adRewardKey('watch-bbbb'));
  });

  it('el mismo watchId no acredita dos veces', async () => {
    ahora();
    const { adReward, repo } = armar({ items: [], completions: [], ads: true });

    await adReward.execute('u1', 'watch-same1');
    const repetido = await adReward.execute('u1', 'watch-same1');

    expect(repetido.balances.geckcoin).toBe(5);
    expect(repo.movimientos.filter((m) => m.reason === 'ad_reward')).toHaveLength(1);
  });

  it('sin watchId cada POST acredita (el servidor genera uno)', async () => {
    ahora();
    const { adReward, repo } = armar({ items: [], completions: [], ads: true });

    await adReward.execute('u1');
    await adReward.execute('u1');

    expect(repo.movimientos.filter((m) => m.reason === 'ad_reward')).toHaveLength(2);
    expect(repo.movimientos[0].key).not.toBe(repo.movimientos[1].key);
  });

  it('con anuncios prendidos, adsHabilitados es true aunque no haya día pendiente', async () => {
    ahora();
    const { get } = armar({ items: [], completions: [], ads: true });
    expect((await get.execute('u1')).pending.adsHabilitados).toBe(true);
  });
});
