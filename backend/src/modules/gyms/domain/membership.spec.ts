// Lo que cuesta caro si falla acá: que un socio aparezca "al día" cuando debe
// (el gym pierde el cobro) o "vencido" cuando pagó (pelea en recepción).
import {
  addMonths,
  canDeleteMember,
  addDays,
  canUndoPayment,
  dueAfterPlan,
  endOfMonth,
  isActiveMember,
  isDayKey,
  monthlyEquivalent,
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
  it('cortes 35 / 120', () => {
    expect(planTier(35)).toBe('S');
    expect(planTier(36)).toBe('M');
    expect(planTier(120)).toBe('M');
    expect(planTier(121)).toBe('L');
  });
});

// Planes: cada pago suma la duración del plan al "pagado hasta".
describe('dueAfterPlan', () => {
  it('mensual suma un mes', () => expect(dueAfterPlan('2026-10-01', 'MONTHLY')).toBe('2026-11-01'));
  it('trimestral suma tres meses', () => expect(dueAfterPlan('2026-10-15', 'QUARTERLY')).toBe('2027-01-15'));
  it('anual suma doce meses', () => expect(dueAfterPlan('2026-10-15', 'YEARLY')).toBe('2027-10-15'));
  it('por día suma un día', () => expect(dueAfterPlan('2026-10-31', 'DAY')).toBe('2026-11-01'));
  it('mensual desde el 31 cae a fin de mes', () => expect(dueAfterPlan('2026-01-31', 'MONTHLY')).toBe('2026-02-28'));
});

describe('addDays', () => {
  it('cruza de mes y de año', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('monthlyEquivalent (ingreso esperado)', () => {
  it('mensual queda igual', () => expect(monthlyEquivalent(25000, 'MONTHLY')).toBe(25000));
  it('trimestral se reparte en 3', () => expect(monthlyEquivalent(66000, 'QUARTERLY')).toBe(22000));
  it('anual se reparte en 12', () => expect(monthlyEquivalent(240000, 'YEARLY')).toBe(20000));
  it('el pase de un día no es recurrente', () => expect(monthlyEquivalent(3000, 'DAY')).toBe(0));
});

describe('paymentStatus con días de aviso configurables', () => {
  it('por defecto avisa 7 días antes', () => expect(paymentStatus('2026-10-25', '2026-10-18')).toBe('soon'));
  it('con 3 días de aviso, a 7 días todavía está al día', () => expect(paymentStatus('2026-10-25', '2026-10-18', 3)).toBe('ok'));
  it('con 14 días de aviso, a 10 días ya es "por vencer"', () => expect(paymentStatus('2026-10-28', '2026-10-18', 14)).toBe('soon'));
  it('vencido es vencido, sin importar el aviso', () => expect(paymentStatus('2026-10-17', '2026-10-18', 30)).toBe('overdue'));
});
