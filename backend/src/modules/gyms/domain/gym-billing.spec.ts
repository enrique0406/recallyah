import { billingStage, setupStage } from './gym-billing';

const created = new Date('2026-10-01T10:00:00Z');
const base = { createdAt: created, paidUntil: null, disabledAt: null };

describe('billingStage', () => {
  it('prueba de 14 días desde la creación', () => {
    expect(billingStage(base, '2026-10-15').stage).toBe('trial');
    expect(billingStage(base, '2026-10-16').stage).toBe('grace');
  });
  it('5 días de gracia y luego solo lectura', () => {
    const g = { ...base, paidUntil: new Date('2026-11-01T12:00:00Z') };
    expect(billingStage(g, '2026-11-01').stage).toBe('active');
    expect(billingStage(g, '2026-11-06').stage).toBe('grace');
    expect(billingStage(g, '2026-11-07')).toMatchObject({ stage: 'readonly', overdueDays: 6 });
  });
  it('suspendido manda sobre todo', () => {
    expect(billingStage({ ...base, disabledAt: new Date() }, '2026-10-02').stage).toBe('suspended');
  });
});

describe('setupStage', () => {
  it('registrado, configurando, listo', () => {
    expect(setupStage({ ownerPhone: null }, 0, 5)).toBe('registered');
    expect(setupStage({ ownerPhone: '1' }, 2, 5)).toBe('configuring');
    expect(setupStage({ ownerPhone: '1' }, 5, 5)).toBe('ready');
  });
});
