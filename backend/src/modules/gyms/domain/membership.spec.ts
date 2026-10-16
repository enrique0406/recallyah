// Lo que cuesta caro si falla acá: que un socio aparezca "al día" cuando debe
// (el gym pierde el cobro) o "vencido" cuando pagó (pelea en recepción).
import {
  addMonths,
  canDeleteMember,
  canUndoPayment,
  endOfMonth,
  isActiveMember,
  isDayKey,
  nextDueDate,
  paymentStatus,
  planTier,
} from './membership';

describe('addMonths', () => {
  it('suma un mes normal', () => expect(addMonths('2026-03-15', 1)).toBe('2026-04-15'));
  it('31 de enero → fin de febrero', () => expect(addMonths('2026-01-31', 1)).toBe('2026-02-28'));
  it('respeta años bisiestos', () => expect(addMonths('2028-01-31', 1)).toBe('2028-02-29'));
  it('cruza de año', () => expect(addMonths('2026-12-10', 1)).toBe('2027-01-10'));
});

describe('paymentStatus', () => {
  const hoy = '2026-10-14';
  it('vence hoy → por vencer (todavía no debe)', () => expect(paymentStatus(hoy, hoy)).toBe('soon'));
  it('venció ayer → vencido', () => expect(paymentStatus('2026-10-13', hoy)).toBe('overdue'));
  it('vence en 7 días → por vencer', () => expect(paymentStatus('2026-10-21', hoy)).toBe('soon'));
  it('vence en 8 días → al día', () => expect(paymentStatus('2026-10-22', hoy)).toBe('ok'));
});

describe('nextDueDate', () => {
  it('extiende desde el vencimiento, no desde hoy (no perdona meses atrasados)', () => {
    expect(nextDueDate('2026-08-01')).toBe('2026-09-01');
  });
});

describe('baja y eliminación', () => {
  const vivo = { leaveDate: null, deletedAt: null };
  const conBaja = { leaveDate: '2026-10-31', deletedAt: null };

  it('sin baja programada no se puede eliminar', () => {
    expect(canDeleteMember(vivo, '2027-01-01')).toBe(false);
  });
  it('con baja programada, el último día todavía es socio y no se elimina', () => {
    expect(isActiveMember(conBaja, '2026-10-31')).toBe(true);
    expect(canDeleteMember(conBaja, '2026-10-31')).toBe(false);
  });
  it('desde el mes siguiente se puede eliminar', () => {
    expect(isActiveMember(conBaja, '2026-11-01')).toBe(false);
    expect(canDeleteMember(conBaja, '2026-11-01')).toBe(true);
  });
  it('fin de mes', () => {
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28');
    expect(endOfMonth('2026-12-31')).toBe('2026-12-31');
  });
});

describe('deshacer pago', () => {
  const t = new Date('2026-10-14T12:00:00Z');
  it('dentro del minuto', () => expect(canUndoPayment(t, new Date('2026-10-14T12:00:59Z'))).toBe(true));
  it('pasado el minuto', () => expect(canUndoPayment(t, new Date('2026-10-14T12:01:01Z'))).toBe(false));
});

describe('isDayKey', () => {
  it('rechaza fechas imposibles', () => {
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-2-3')).toBe(false);
    expect(isDayKey('2026-02-28')).toBe(true);
  });
});

describe('planTier', () => {
  it('cortes 25 / 120', () => {
    expect(planTier(25)).toBe('S');
    expect(planTier(26)).toBe('M');
    expect(planTier(120)).toBe('M');
    expect(planTier(121)).toBe('L');
  });
});
