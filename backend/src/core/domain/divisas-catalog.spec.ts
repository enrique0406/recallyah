import { GCOIN_TO_GECKCOIN } from './coins';
import {
  CONVERSION_PACKS,
  IAP_GCOIN_PACKS,
  conversionPack,
  iapGcoinPack,
  iapGcoinPackByProduct,
} from './divisas-catalog';

describe('packs IAP de gcoin', () => {
  it('los tres tiers con su gcoin y productId', () => {
    const byId = Object.fromEntries(IAP_GCOIN_PACKS.map((p) => [p.id, p]));
    expect(byId['gcoin.monton']).toMatchObject({ gcoin: 100, productId: 'com.recallyah.gcoins.100', tier: 'monton' });
    expect(byId['gcoin.bolsa']).toMatchObject({ gcoin: 330, productId: 'com.recallyah.gcoins.330', tier: 'bolsa', popular: true });
    expect(byId['gcoin.cofre']).toMatchObject({ gcoin: 600, productId: 'com.recallyah.gcoins.600', tier: 'cofre' });
  });

  it('se resuelve por id y por productId', () => {
    expect(iapGcoinPack('gcoin.bolsa')?.gcoin).toBe(330);
    expect(iapGcoinPackByProduct('com.recallyah.gcoins.600')?.id).toBe('gcoin.cofre');
    expect(iapGcoinPack('no.existe')).toBeUndefined();
    expect(iapGcoinPackByProduct('no_existe')).toBeUndefined();
  });
});

describe('packs de cambio gcoin → geckcoin', () => {
  it('cada pack entrega exactamente gcoinCost * rate', () => {
    for (const p of CONVERSION_PACKS) {
      expect(p.geckcoinOut).toBe(p.gcoinCost * GCOIN_TO_GECKCOIN);
    }
  });

  it('la tabla del spec (rate 2)', () => {
    const tabla = CONVERSION_PACKS.map((p) => [p.gcoinCost, p.geckcoinOut]);
    expect(tabla).toEqual([
      [50, 100],
      [150, 300],
      [250, 500],
      [500, 1000],
      [1000, 2000],
    ]);
  });

  it('se resuelve por id', () => {
    expect(conversionPack('convert.250')).toMatchObject({ gcoinCost: 250, geckcoinOut: 500 });
    expect(conversionPack('no.existe')).toBeUndefined();
  });
});
