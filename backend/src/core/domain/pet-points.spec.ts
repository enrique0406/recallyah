// La fórmula de puntos es la base de la progresión del gecko y, en breve, de la
// economía de monedas. Un error acá no se ve: no rompe nada, solo hace que la gente
// avance más rápido o más lento de lo que se diseñó, y para cuando se nota ya hay
// usuarios con progreso mal calculado que no se puede deshacer sin quitarles algo.
//
// Lo que estos tests fijan:
//   1. Los bordes exactos de los tramos (el off-by-one del evento 10 vs 11 vs 20 vs 21).
//   2. La PARIDAD con la fórmula vieja: nadie del plan gratis pierde progreso al migrar.
import {
  GECKO_SPAN,
  MAX_POINTS,
  PHASE_BOUNDS,
  geckoPhase,
  pointsForDay,
  totalPoints,
  unlockedGeckoCount,
  withinGeckoPoints,
} from './pet-points';

describe('pointsForDay: tramos con rendimientos decrecientes', () => {
  it('un día sin eventos no da puntos', () => {
    expect(pointsForDay(0)).toBe(0);
    expect(pointsForDay(-3)).toBe(0); // defensivo: nunca debería llegar negativo
  });

  it('los primeros 10 eventos valen 10 c/u', () => {
    expect(pointsForDay(1)).toBe(10);
    expect(pointsForDay(5)).toBe(50);
    expect(pointsForDay(10)).toBe(100);
  });

  it('del 11 al 20 valen 5 c/u', () => {
    expect(pointsForDay(11)).toBe(105); // 100 + 5
    expect(pointsForDay(15)).toBe(125); // 100 + 25
    expect(pointsForDay(20)).toBe(150); // 100 + 50
  });

  it('del 21 en adelante valen 2 c/u', () => {
    expect(pointsForDay(21)).toBe(152); // 100 + 50 + 2
    expect(pointsForDay(25)).toBe(160); // 100 + 50 + 10
    expect(pointsForDay(100)).toBe(310); // 100 + 50 + 160
  });

  it('es monótona: un evento más nunca resta puntos', () => {
    for (let n = 1; n <= 60; n++) {
      expect(pointsForDay(n)).toBeGreaterThan(pointsForDay(n - 1));
    }
  });
});

describe('paridad con la fórmula vieja (1 punto por completion)', () => {
  // Antes: puntos = cantidad de completions, y la fase 2 estaba en 80.
  // Ahora: umbrales ×10. Para que nadie del plan gratis pierda progreso, un día de
  // hasta 10 eventos tiene que valer EXACTAMENTE 10× lo de antes.
  it('un día dentro del cupo del plan gratis vale 10× la fórmula vieja', () => {
    for (let n = 0; n <= 10; n++) {
      expect(pointsForDay(n)).toBe(n * 10);
    }
  });

  // Con los tramos parejos (900 c/u) el free necesita 9 días en vez de 8 para la
  // fase 2. El gecko COMPLETO sigue costando lo mismo: 2700 pts = 27 días.
  it('un free que completa sus 10 eventos llega a fase 2 en 9 días', () => {
    const dias = Array(9).fill(10);
    expect(totalPoints(dias)).toBe(900);
    expect(geckoPhase(totalPoints(dias))).toBe(2);

    const ochoDias = Array(8).fill(10);
    expect(geckoPhase(totalPoints(ochoDias))).toBe(1); // al 8.º día todavía no
  });
});

describe('totalPoints', () => {
  it('sin días no hay puntos', () => {
    expect(totalPoints([])).toBe(0);
  });

  it('suma cada día por separado, no el total de eventos', () => {
    // 3 días de 10 eventos = 300. Si se sumaran los 30 eventos como si fueran un
    // solo día darían 150 — que es justo el error que este test previene.
    expect(totalPoints([10, 10, 10])).toBe(300);
    expect(pointsForDay(30)).toBe(170);
  });

  it('el orden de los días no cambia el total', () => {
    expect(totalPoints([25, 3, 12])).toBe(totalPoints([12, 25, 3]));
  });
});

describe('fases y colección', () => {
  it('los umbrales son los esperados', () => {
    expect(PHASE_BOUNDS).toEqual([0, 900, 1800, 2700]);
    expect(GECKO_SPAN).toBe(2700);
    expect(MAX_POINTS).toBe(2700);
  });

  it('geckoPhase respeta los bordes', () => {
    expect(geckoPhase(0)).toBe(1);
    expect(geckoPhase(899)).toBe(1);
    expect(geckoPhase(900)).toBe(2);
    expect(geckoPhase(1799)).toBe(2);
    expect(geckoPhase(1800)).toBe(3);
    expect(geckoPhase(2700)).toBe(3);
  });

  it('un gecko se completa a los 2700 y ahí se desbloquea el siguiente', () => {
    expect(unlockedGeckoCount(0)).toBe(1);
    expect(unlockedGeckoCount(2699)).toBe(1);
    expect(unlockedGeckoCount(2700)).toBe(2);
    expect(unlockedGeckoCount(5400)).toBe(3);
  });

  it('la colección topa en 3 geckos por más puntos que se acumulen', () => {
    expect(unlockedGeckoCount(999_999)).toBe(3);
  });

  it('withinGeckoPoints reinicia el contador en cada gecko', () => {
    expect(withinGeckoPoints(0)).toBe(0);
    expect(withinGeckoPoints(2699)).toBe(2699);
    expect(withinGeckoPoints(2700)).toBe(0); // arranca el segundo gecko
    expect(withinGeckoPoints(2750)).toBe(50);
  });
});
