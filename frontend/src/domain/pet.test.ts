import { describe, expect, it } from 'vitest';
import {
  geckoPhase,
  phaseProgress,
  phaseTarget,
  petPoints,
  incubationDayCount,
  PHASE_BOUNDS,
  MAX_POINTS,
} from './pet';
import type { Completion } from './types';

const comp = (itemId: string, day: string): Completion => ({
  id: `${itemId}-${day}`,
  itemId,
  day,
  count: 1,
});

describe('geckoPhase', () => {
  it('asigna fase según los umbrales', () => {
    expect(geckoPhase(PHASE_BOUNDS[0])).toBe(1);
    expect(geckoPhase(PHASE_BOUNDS[1])).toBe(2);
    expect(geckoPhase(PHASE_BOUNDS[2])).toBe(3);
  });
  it('topa en fase 3 al pasar el máximo', () => {
    expect(geckoPhase(MAX_POINTS + 100)).toBe(3);
  });
  it('es monótona', () => {
    let prev = 0;
    for (let p = 0; p <= MAX_POINTS + 10; p++) {
      const ph = geckoPhase(p);
      expect(ph).toBeGreaterThanOrEqual(prev);
      prev = ph;
    }
  });
});

describe('phaseProgress', () => {
  it('siempre está en [0,1]', () => {
    for (let p = 0; p <= MAX_POINTS + 10; p += 1) {
      const x = phaseProgress(p);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
    }
  });
  it('llega a 1 al alcanzar la meta de la fase', () => {
    expect(phaseProgress(MAX_POINTS)).toBe(1);
  });
  it('phaseTarget es el fin de la fase actual', () => {
    expect(phaseTarget(PHASE_BOUNDS[0])).toBe(PHASE_BOUNDS[1]);
  });
});

describe('petPoints', () => {
  it('cuenta 1 por cada evento completado (cualquier ítem)', () => {
    const cs = [comp('a', '2026-01-01'), comp('b', '2026-01-01'), comp('a', '2026-01-02')];
    expect(petPoints(cs)).toBe(3);
  });
  it('0 sin completions', () => {
    expect(petPoints([])).toBe(0);
  });
});

describe('incubationDayCount', () => {
  it('cuenta los días distintos con la app abierta', () => {
    expect(incubationDayCount(['2026-01-01', '2026-01-02', '2026-01-03'])).toBe(3);
    expect(incubationDayCount([])).toBe(0);
  });
});
