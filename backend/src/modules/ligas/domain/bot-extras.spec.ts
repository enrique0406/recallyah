import { isCleanName } from './name-moderation';
import { BOT_NAMES, pickBotNames } from './bot-names';
import { BOT_DAILY_HOURS, BOT_HOURLY_SECONDS, rollBotHourlySeconds } from './bot-progress';

describe('isCleanName', () => {
  it('acepta nombres normales inventados', () => {
    for (const name of ['Los de siempre', 'Guerreros del foco', 'Team Recallyah', 'Águilas 99']) {
      expect(isCleanName(name)).toBe(true);
    }
  });

  it('rechaza contenido sexual/insultante, incluso disfrazado', () => {
    for (const name of ['puta madre', 'P.U.T.A', 's3x0', 'fuck you', 'Pörno', 'coño']) {
      expect(isCleanName(name)).toBe(false);
    }
  });

  it('rechaza nombres que quedan vacíos tras normalizar', () => {
    expect(isCleanName('   ')).toBe(false);
    expect(isCleanName('----')).toBe(false);
  });
});

describe('pickBotNames', () => {
  it('no repite mientras alcanza el pool', () => {
    const names = pickBotNames(14, () => 0.5);
    expect(names).toHaveLength(14);
    expect(new Set(names).size).toBe(14);
    expect(names.every((n) => BOT_NAMES.includes(n))).toBe(true);
  });

  it('si piden más que el pool, recicla con sufijo sin repetir exacto', () => {
    const names = pickBotNames(BOT_NAMES.length + 3, () => 0);
    expect(names).toHaveLength(BOT_NAMES.length + 3);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('BOT_HOURLY_SECONDS deriva de las horas/día del tier', () => {
  it('bronce ~8–15 h/día → 1200–2250 s/hora', () => {
    expect(BOT_HOURLY_SECONDS[1]).toEqual([1200, 2250]);
  });

  it('sube monótonamente por tier', () => {
    const maxByTier = Object.keys(BOT_DAILY_HOURS).map((t) => BOT_HOURLY_SECONDS[Number(t)][1]);
    for (let i = 1; i < maxByTier.length; i++) {
      expect(maxByTier[i]).toBeGreaterThanOrEqual(maxByTier[i - 1]);
    }
  });

  it('la suma diaria (24 tiradas al máximo) se queda por debajo de 24 h', () => {
    for (const tier of Object.keys(BOT_DAILY_HOURS).map(Number)) {
      const dailyMaxSeconds = rollBotHourlySeconds(tier, () => 0.999) * 24;
      expect(dailyMaxSeconds).toBeLessThan(24 * 3600);
    }
  });
});
