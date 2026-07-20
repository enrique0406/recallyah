// Acá se mueve saldo. Los tres errores que más caro salen:
//   1. Acreditar dos veces (el usuario cobra el mismo día dos veces).
//   2. Usar el día del SERVIDOR en vez del día LOCAL del usuario — alguien en Tokio
//      cobraría por un día que para él ya pasó, o cobraría dos veces en el borde.
//   3. Acreditar la moneda equivocada. `gcoin` se compra con plata real: si el
//      reclamo diario la acreditara, se estaría regalando dinero.
import { ClaimDailyUseCase, GetCoinsUseCase, dailyKey } from './coins.use-cases';

const SALDO_CERO = { geckcoin: 0, gcoin: 0 };

// Repo falso con ESTADO real: implementa la idempotencia como la de verdad (una
// clave usada no vuelve a acreditar), para poder afirmar sobre el RESULTADO y no
// sobre "se llamó al método X".
const fakeRepo = () => {
  const claves = new Set<string>();
  const saldo = { ...SALDO_CERO };
  const movimientos: { currency: string; delta: number; key: string }[] = [];
  return {
    movimientos,
    balances: jest.fn().mockImplementation(() => Promise.resolve({ ...saldo })),
    hasEntry: jest.fn((_u: string, k: string) => Promise.resolve(claves.has(k))),
    credit: jest.fn((input: { currency: string; delta: number; idempotencyKey: string }) => {
      if (claves.has(input.idempotencyKey)) {
        return Promise.resolve({ applied: false, balances: { ...saldo } });
      }
      claves.add(input.idempotencyKey);
      saldo[input.currency as 'geckcoin' | 'gcoin'] += input.delta;
      movimientos.push({
        currency: input.currency,
        delta: input.delta,
        key: input.idempotencyKey,
      });
      return Promise.resolve({ applied: true, balances: { ...saldo } });
    }),
  };
};

// 2026-07-20 es lunes. Un item sin `days` aplica todos los días.
const item = (id: string) => ({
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
  tags: [],
});

const armar = (opts: {
  timezone: string;
  items: ReturnType<typeof item>[];
  completions: { itemId: string; day: string; count?: number }[];
}) => {
  const repo = fakeRepo();
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ timezone: opts.timezone }) },
  };
  const listItems = { execute: jest.fn().mockResolvedValue(opts.items) };
  const listComps = { execute: jest.fn().mockResolvedValue(opts.completions) };
  const get = new GetCoinsUseCase(
    repo as never,
    prisma as never,
    listItems as never,
    listComps as never,
  );
  return { repo, get, claim: new ClaimDailyUseCase(repo as never, get) };
};

describe('ClaimDailyUseCase — idempotencia', () => {
  it('reclamar dos veces el mismo día acredita UNA sola vez', async () => {
    const hoy = '2026-07-20';
    jest.useFakeTimers().setSystemTime(new Date(`${hoy}T15:00:00Z`));

    const { repo, claim } = armar({
      timezone: 'America/Costa_Rica',
      items: [item('a'), item('b'), item('c')],
      completions: [
        { itemId: 'a', day: hoy },
        { itemId: 'b', day: hoy },
        { itemId: 'c', day: hoy },
      ],
    });

    const primero = await claim.execute('u1');
    const segundo = await claim.execute('u1');

    // 3 programados, 3 cumplidos → tramo 1-3 = 5 monedas.
    expect(primero.balances.geckcoin).toBe(5);
    expect(segundo.balances.geckcoin).toBe(5); // NO se duplicó
    expect(repo.movimientos).toHaveLength(1);

    jest.useRealTimers();
  });

  it('no acredita nada si no se cumplió nada', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-20T15:00:00Z'));
    const { repo, claim } = armar({
      timezone: 'America/Costa_Rica',
      items: [item('a'), item('b')],
      completions: [],
    });

    const r = await claim.execute('u1');

    expect(r.balances.geckcoin).toBe(0);
    expect(repo.credit).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('no acredita nada si no había nada programado', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-20T15:00:00Z'));
    const { repo, claim } = armar({
      timezone: 'America/Costa_Rica',
      items: [],
      completions: [],
    });

    const r = await claim.execute('u1');

    expect(r.today.programados).toBe(0);
    expect(r.today.cobrable).toBe(0);
    expect(repo.credit).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});

describe('ClaimDailyUseCase — la moneda es geckcoin y no se negocia', () => {
  it('acredita geckcoin, NUNCA gcoin', async () => {
    const hoy = '2026-07-20';
    jest.useFakeTimers().setSystemTime(new Date(`${hoy}T15:00:00Z`));

    const { repo, claim } = armar({
      timezone: 'America/Costa_Rica',
      items: [item('a')],
      completions: [{ itemId: 'a', day: hoy }],
    });

    const r = await claim.execute('u1');

    expect(repo.movimientos[0].currency).toBe('geckcoin');
    expect(r.balances.gcoin).toBe(0);
    // gcoin se compra con plata real: ningún camino de este módulo debe tocarla.
    expect(repo.movimientos.some((m) => m.currency === 'gcoin')).toBe(false);
    jest.useRealTimers();
  });
});

describe('ClaimDailyUseCase — el día es el LOCAL del usuario', () => {
  // 2026-07-21 a las 02:00 UTC. En Costa Rica (UTC-6) todavía es el 20 por la
  // noche; en Tokio (UTC+9) ya son las 11:00 del 21. Si el servidor usara su propia
  // fecha, uno de los dos cobraría por el día equivocado.
  const INSTANTE = new Date('2026-07-21T02:00:00Z');

  it('en Costa Rica todavía es el día anterior', async () => {
    jest.useFakeTimers().setSystemTime(INSTANTE);
    const { repo, claim } = armar({
      timezone: 'America/Costa_Rica',
      items: [item('a')],
      completions: [{ itemId: 'a', day: '2026-07-20' }],
    });

    const r = await claim.execute('u1');

    expect(r.today.day).toBe('2026-07-20');
    expect(repo.movimientos[0].key).toBe(dailyKey('2026-07-20'));
    jest.useRealTimers();
  });

  it('en Tokio ya es el día siguiente, en el mismo instante', async () => {
    jest.useFakeTimers().setSystemTime(INSTANTE);
    const { repo, claim } = armar({
      timezone: 'Asia/Tokyo',
      items: [item('a')],
      completions: [{ itemId: 'a', day: '2026-07-21' }],
    });

    const r = await claim.execute('u1');

    expect(r.today.day).toBe('2026-07-21');
    expect(repo.movimientos[0].key).toBe(dailyKey('2026-07-21'));
    jest.useRealTimers();
  });
});

describe('GetCoinsUseCase — el estado que ve la app', () => {
  it('informa lo cobrable sin acreditar nada', async () => {
    const hoy = '2026-07-20';
    jest.useFakeTimers().setSystemTime(new Date(`${hoy}T15:00:00Z`));

    const { repo, get } = armar({
      timezone: 'America/Costa_Rica',
      items: [item('a'), item('b'), item('c'), item('d')], // 4 → tramo 4-7 = 8
      completions: [
        { itemId: 'a', day: hoy },
        { itemId: 'b', day: hoy },
      ],
    });

    const estado = await get.execute('u1');

    expect(estado.today).toMatchObject({
      day: hoy,
      programados: 4,
      cumplidos: 2,
      cap: 8,
      cobrable: 4, // floor(8 * 2/4)
      cobrado: false,
    });
    expect(repo.credit).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('una vez cobrado, lo cobrable pasa a 0 y queda marcado', async () => {
    const hoy = '2026-07-20';
    jest.useFakeTimers().setSystemTime(new Date(`${hoy}T15:00:00Z`));

    const { get, claim } = armar({
      timezone: 'America/Costa_Rica',
      items: [item('a')],
      completions: [{ itemId: 'a', day: hoy }],
    });

    await claim.execute('u1');
    const estado = await get.execute('u1');

    expect(estado.today.cobrado).toBe(true);
    expect(estado.today.cobrable).toBe(0);
    jest.useRealTimers();
  });
});
