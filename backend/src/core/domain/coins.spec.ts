// Estas funciones deciden cuánta moneda recibe cada usuario cada día. Un error acá
// no rompe nada visible: solo paga de más o de menos, y para cuando se nota ya hay
// saldos repartidos que no se pueden quitar sin que alguien pierda algo que le dimos.
//
// Lo que fijan estos tests:
//   1. Los bordes exactos de los tramos (el off-by-one de 3/4, 7/8, 14/15).
//   2. Que el techo sea techo de verdad, por más eventos que se programen.
//   3. Que el parcial redondee HACIA ABAJO.
//   4. Que un día sin nada programado no divida por cero.
import {
  AD_REWARD_GECKCOIN,
  GCOIN_TO_GECKCOIN,
  GECKCOIN_DAILY_CAP,
  claimableFor,
  dailyCapFor,
  gcoinToGeckcoin,
} from './coins';

describe('dailyCapFor: techo del día según eventos programados', () => {
  it('sin eventos programados no hay techo que repartir', () => {
    expect(dailyCapFor(0)).toBe(0);
    expect(dailyCapFor(-2)).toBe(0); // defensivo: nunca debería llegar negativo
  });

  it('tramo 1-3 → 5 monedas', () => {
    expect(dailyCapFor(1)).toBe(5);
    expect(dailyCapFor(3)).toBe(5);
  });

  it('tramo 4-7 → 8 monedas', () => {
    expect(dailyCapFor(4)).toBe(8);
    expect(dailyCapFor(7)).toBe(8);
  });

  it('tramo 8-14 → 12 monedas', () => {
    expect(dailyCapFor(8)).toBe(12);
    expect(dailyCapFor(14)).toBe(12);
  });

  it('de 15 en adelante se queda en el techo', () => {
    expect(dailyCapFor(15)).toBe(GECKCOIN_DAILY_CAP);
    expect(dailyCapFor(40)).toBe(GECKCOIN_DAILY_CAP);
    expect(dailyCapFor(999)).toBe(GECKCOIN_DAILY_CAP);
  });

  it('nunca pasa del techo, por más eventos que haya', () => {
    for (let n = 1; n <= 200; n++) {
      expect(dailyCapFor(n)).toBeLessThanOrEqual(GECKCOIN_DAILY_CAP);
    }
  });

  it('es monótona: más eventos programados nunca baja el techo', () => {
    for (let n = 1; n <= 200; n++) {
      expect(dailyCapFor(n)).toBeGreaterThanOrEqual(dailyCapFor(n - 1));
    }
  });
});

describe('claimableFor: cuánto se cobra según lo cumplido', () => {
  it('un día sin nada programado no paga y no divide por cero', () => {
    expect(claimableFor(0, 0)).toBe(0);
    expect(Number.isNaN(claimableFor(0, 5))).toBe(false);
    expect(claimableFor(0, 5)).toBe(0);
  });

  it('cumplir todo paga el techo del tramo', () => {
    expect(claimableFor(3, 3)).toBe(5);
    expect(claimableFor(7, 7)).toBe(8);
    expect(claimableFor(14, 14)).toBe(12);
    expect(claimableFor(30, 30)).toBe(12);
  });

  it('no cumplir nada no paga nada', () => {
    expect(claimableFor(10, 0)).toBe(0);
  });

  it('el parcial redondea HACIA ABAJO', () => {
    // 10 programados → techo 12. La mitad son 6 exactos.
    expect(claimableFor(10, 5)).toBe(6);
    // 3 programados → techo 5. Uno de tres es 1.67 → 1, no 2.
    expect(claimableFor(3, 1)).toBe(1);
    // 3 de 3 eventos con techo 5: dos tercios son 3.33 → 3.
    expect(claimableFor(3, 2)).toBe(3);
    // 7 programados → techo 8. Cuatro séptimos son 4.57 → 4.
    expect(claimableFor(7, 4)).toBe(4);
  });

  it('cumplir de más no paga de más', () => {
    // Dato inconsistente (más cumplidos que programados): se acota al techo.
    expect(claimableFor(3, 99)).toBe(5);
  });

  it('nunca paga por encima del techo del tramo, en ninguna combinación', () => {
    for (let prog = 1; prog <= 40; prog++) {
      for (let hechos = 0; hechos <= prog; hechos++) {
        const pago = claimableFor(prog, hechos);
        expect(pago).toBeGreaterThanOrEqual(0);
        expect(pago).toBeLessThanOrEqual(dailyCapFor(prog));
        expect(pago).toBeLessThanOrEqual(GECKCOIN_DAILY_CAP);
      }
    }
  });

  it('es monótona en lo cumplido: hacer una cosa más nunca paga menos', () => {
    for (let hechos = 1; hechos <= 14; hechos++) {
      expect(claimableFor(14, hechos)).toBeGreaterThanOrEqual(claimableFor(14, hechos - 1));
    }
  });
});

describe('conversión gcoin → geckcoin', () => {
  it('1 gcoin da 2 geckcoin', () => {
    expect(GCOIN_TO_GECKCOIN).toBe(2);
    expect(gcoinToGeckcoin(1)).toBe(2);
    expect(gcoinToGeckcoin(10)).toBe(20);
  });

  it('cantidades no positivas no dan nada', () => {
    expect(gcoinToGeckcoin(0)).toBe(0);
    expect(gcoinToGeckcoin(-5)).toBe(0);
  });

  it('trunca los fraccionarios en vez de regalar', () => {
    expect(gcoinToGeckcoin(2.9)).toBe(4);
  });

  // Este test es un candado de producto, no de código: si alguien agrega la función
  // inversa, la app pasa a ser una casa de cambio (progreso → dinero).
  it('NO existe la conversión inversa', async () => {
    const mod: Record<string, unknown> = await import('./coins');
    const inversas = Object.keys(mod).filter((k) => /geckcoinToGcoin|toGcoin/i.test(k));
    expect(inversas).toEqual([]);
  });
});

describe('rewarded de la tienda', () => {
  it('paga 5 geckcoin', () => {
    expect(AD_REWARD_GECKCOIN).toBe(5);
  });
});
