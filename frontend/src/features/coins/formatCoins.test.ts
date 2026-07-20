// El HUD de monedas vive en una barra de ancho fijo. Si el formato deja crecer el
// número, el HUD se come el título de la pantalla — y como las monedas se acumulan
// para siempre y todavía no hay nada que las gaste, los saldos grandes van a llegar.
//
// Lo que fijan estos tests: el techo de 4 caracteres y que nunca se redondee HACIA
// ARRIBA (mostrar "1M" con 999.900 monedas se lee como que ya llegaste al millón).
import { describe, expect, it } from 'vitest';
import { formatCoins } from './formatCoins';

describe('formatCoins', () => {
  it('por debajo de mil va entero', () => {
    expect(formatCoins(0)).toBe('0');
    expect(formatCoins(7)).toBe('7');
    expect(formatCoins(999)).toBe('999');
  });

  it('miles con un decimal solo por debajo de 10K', () => {
    expect(formatCoins(1_000)).toBe('1K');
    expect(formatCoins(1_200)).toBe('1,2K');
    expect(formatCoins(9_900)).toBe('9,9K');
    expect(formatCoins(12_000)).toBe('12K');
    expect(formatCoins(999_000)).toBe('999K');
  });

  it('millones', () => {
    expect(formatCoins(1_000_000)).toBe('1M');
    expect(formatCoins(2_500_000)).toBe('2,5M');
    expect(formatCoins(12_000_000)).toBe('12M');
  });

  it('miles de millones', () => {
    expect(formatCoins(1_000_000_000)).toBe('1B');
    expect(formatCoins(3_400_000_000)).toBe('3,4B');
  });

  it('trunca hacia abajo, nunca redondea hacia arriba', () => {
    // Con 999.900 todavía NO hay un millón: decir "1M" sería mentir.
    expect(formatCoins(999_900)).toBe('999K');
    expect(formatCoins(1_999_999)).toBe('1,9M');
    expect(formatCoins(1_099)).toBe('1K');
  });

  it('nunca pasa de 4 caracteres', () => {
    const casos = [0, 1, 999, 1_000, 9_999, 99_999, 999_999, 1_000_000, 999_999_999, 9_999_999_999];
    for (const n of casos) {
      expect(formatCoins(n).length).toBeLessThanOrEqual(4);
    }
  });

  it('es monótona: más monedas nunca muestran un valor menor', () => {
    // Comprobación de humo sobre el orden de magnitud, no sobre el string.
    const orden = [500, 1_500, 15_000, 150_000, 1_500_000, 15_000_000];
    const sufijos = orden.map((n) => formatCoins(n).replace(/[\d,]/g, ''));
    expect(sufijos).toEqual(['', 'K', 'K', 'K', 'M', 'M']);
  });

  it('aguanta basura sin romper el HUD', () => {
    expect(formatCoins(-5)).toBe('0');
    expect(formatCoins(NaN)).toBe('0');
    expect(formatCoins(Infinity)).toBe('0');
  });
});
