import { describe, expect, it } from 'vitest';
import { resolveReminderTime, deriveReminderMode } from './reminder';

describe('resolveReminderTime', () => {
  it('none → undefined', () => {
    expect(resolveReminderTime('none', '07:00', '08:00')).toBeUndefined();
  });
  it('exact → la hora exacta', () => {
    expect(resolveReminderTime('exact', '06:30', '08:00')).toBe('06:30');
  });
  it('offset → resta minutos a la hora de inicio', () => {
    expect(resolveReminderTime('15', '', '08:00')).toBe('07:45');
    expect(resolveReminderTime('60', '', '08:00')).toBe('07:00');
  });
  it('offset sin hora de inicio → undefined', () => {
    expect(resolveReminderTime('15', '', undefined)).toBeUndefined();
  });
  it('no cruza a la noche anterior (tope 00:00)', () => {
    expect(resolveReminderTime('30', '', '00:10')).toBe('00:00');
  });
});

describe('deriveReminderMode', () => {
  it('sin recordatorio → none', () => {
    expect(deriveReminderMode(undefined, '08:00').mode).toBe('none');
  });
  it('reconstruye el offset si coincide con la hora de inicio', () => {
    expect(deriveReminderMode('07:45', '08:00').mode).toBe('15');
  });
  it('hora que no es offset conocido → exact', () => {
    expect(deriveReminderMode('06:13', '08:00').mode).toBe('exact');
  });
});
