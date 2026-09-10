// Este archivo decide el numerador y el denominador con los que se paga la moneda
// del día. Los dos errores que más caro salen acá:
//   - contar de más en el denominador → el usuario nunca llega al 100% y cobra menos
//     de lo que le corresponde, sin entender por qué
//   - contar de menos → se paga por días que no se cumplieron
//
// Fija en particular las dos correcciones deliberadas respecto de
// `context-builder.service.ts`: que cuenten rutinas y eventos (no solo hábitos) y
// que `days_per_week` salga del denominador al cerrar su cuota semanal.
import { isDoneOn, isScheduledOn, scheduleFor, weekStartOf } from './day-schedule';
import type { ItemEntity } from '../../modules/items/domain/item.entity';
import type { HabitTarget, Weekday } from './types';

// 2026-07-20 es LUNES. Toda la semana de los tests arranca ahí.
const LUNES = '2026-07-20';
const MARTES = '2026-07-21';
const MIERCOLES = '2026-07-22';
const JUEVES = '2026-07-23';

const item = (over: Partial<ItemEntity> = {}): ItemEntity => ({
  id: 'i1',
  userId: 'u1',
  text: 'algo',
  startTime: null,
  endTime: null,
  reminderTime: null,
  date: null,
  days: null,
  tag: null,
  isHabit: false,
  order: 0,
  archived: false,
  frozen: false,
  createdAt: new Date('2026-01-01'),
  target: null,
  repDurationMin: null,
  tags: [],
  ...over,
});

const hecho = (itemId: string, day: string, count = 1) => ({ itemId, day, count });

describe('weekStartOf: la semana arranca el lunes', () => {
  it('el lunes es su propio inicio de semana', () => {
    expect(weekStartOf(LUNES)).toBe(LUNES);
  });
  it('el jueves pertenece a la semana de ese lunes', () => {
    expect(weekStartOf(JUEVES)).toBe(LUNES);
  });
  it('el domingo cierra la semana del lunes anterior, no abre una nueva', () => {
    expect(weekStartOf('2026-07-26')).toBe(LUNES); // domingo
    expect(weekStartOf('2026-07-27')).toBe('2026-07-27'); // lunes siguiente
  });
});

describe('qué cuenta como programado', () => {
  it('un item sin días aplica todos los días', () => {
    expect(isScheduledOn(item(), LUNES, [])).toBe(true);
    expect(isScheduledOn(item(), JUEVES, [])).toBe(true);
  });

  it('una RUTINA (no hábito) cuenta: es la corrección principal', () => {
    // context-builder filtra por `isHabit` y dejaría esto afuera. Quien organiza su
    // día con rutinas no cobraría nunca.
    const rutina = item({ isHabit: false, days: [1] as Weekday[] });
    expect(isScheduledOn(rutina, LUNES, [])).toBe(true);
    expect(isScheduledOn(rutina, MARTES, [])).toBe(false);
  });

  it('un EVENTO de fecha fija cuenta solo en su día, sin proyectarse por weekday', () => {
    const evento = item({ date: MARTES, days: [1] as Weekday[] });
    expect(isScheduledOn(evento, MARTES, [])).toBe(true);
    expect(isScheduledOn(evento, LUNES, [])).toBe(false); // aunque el lunes esté en days
  });

  it('specific_days respeta los días del target', () => {
    const target: HabitTarget = { type: 'specific_days', days: [1, 3] as Weekday[] };
    const h = item({ isHabit: true, target });
    expect(isScheduledOn(h, LUNES, [])).toBe(true);
    expect(isScheduledOn(h, MARTES, [])).toBe(false);
    expect(isScheduledOn(h, MIERCOLES, [])).toBe(true);
  });

  it('archivados y congelados no cuentan', () => {
    expect(isScheduledOn(item({ archived: true }), LUNES, [])).toBe(false);
    expect(isScheduledOn(item({ frozen: true }), LUNES, [])).toBe(false);
  });
});

describe('days_per_week: sale del denominador al cerrar la cuota', () => {
  const target: HabitTarget = { type: 'days_per_week', count: 3 };
  const h = item({ id: 'gym', isHabit: true, target });

  it('vence mientras falte cuota en la semana', () => {
    expect(isScheduledOn(h, LUNES, [])).toBe(true);
    expect(isScheduledOn(h, MARTES, [hecho('gym', LUNES)])).toBe(true);
  });

  it('el día en que se CIERRA la cuota sigue contando', () => {
    // Con 2 hechas antes, el tercer día todavía vence: si no, cumplir lo haría
    // desaparecer del denominador y el usuario perdería el crédito justo ese día.
    const previas = [hecho('gym', LUNES), hecho('gym', MARTES)];
    expect(isScheduledOn(h, MIERCOLES, previas)).toBe(true);
    // Y ese mismo día, ya marcado, cuenta como cumplido.
    const conHoy = [...previas, hecho('gym', MIERCOLES)];
    expect(isScheduledOn(h, MIERCOLES, conHoy)).toBe(true);
    expect(isDoneOn(h, MIERCOLES, conHoy)).toBe(true);
  });

  it('cerrada la cuota, deja de venir el resto de la semana', () => {
    const tres = [hecho('gym', LUNES), hecho('gym', MARTES), hecho('gym', MIERCOLES)];
    expect(isScheduledOn(h, JUEVES, tres)).toBe(false);
  });

  it('la cuota se reinicia el lunes siguiente', () => {
    const semanaPasada = [
      hecho('gym', '2026-07-13'),
      hecho('gym', '2026-07-14'),
      hecho('gym', '2026-07-15'),
    ];
    expect(isScheduledOn(h, LUNES, semanaPasada)).toBe(true);
  });
});

describe('isDoneOn: los hábitos con contador no se cumplen con una marca', () => {
  const target: HabitTarget = { type: 'daily', count: 9 };
  const agua = item({ id: 'agua', isHabit: true, target });

  it('1 de 9 NO está hecho', () => {
    expect(isDoneOn(agua, LUNES, [hecho('agua', LUNES, 1)])).toBe(false);
  });
  it('9 de 9 sí', () => {
    expect(isDoneOn(agua, LUNES, [hecho('agua', LUNES, 9)])).toBe(true);
  });
  it('pasarse también cuenta', () => {
    expect(isDoneOn(agua, LUNES, [hecho('agua', LUNES, 12)])).toBe(true);
  });
  it('sin fila no está hecho', () => {
    expect(isDoneOn(agua, LUNES, [])).toBe(false);
  });
  it('con meta 1 basta que exista la fila, aunque no traiga count', () => {
    const simple = item({ id: 's' });
    expect(isDoneOn(simple, LUNES, [{ itemId: 's', day: LUNES }])).toBe(true);
  });
});

describe('scheduleFor: el resumen que alimenta el pago', () => {
  it('cuenta hábitos, rutinas y eventos juntos', () => {
    const items = [
      item({ id: 'h', isHabit: true }),
      item({ id: 'r', isHabit: false }),
      item({ id: 'e', date: LUNES }),
    ];
    expect(scheduleFor(items, LUNES, [])).toEqual({ programados: 3, cumplidos: 0 });
  });

  it('cuenta como cumplidos solo los que realmente se cerraron', () => {
    const target: HabitTarget = { type: 'daily', count: 5 };
    const items = [
      item({ id: 'h', isHabit: true }),
      item({ id: 'r' }),
      item({ id: 'agua', isHabit: true, target }),
    ];
    const comps = [hecho('h', LUNES), hecho('agua', LUNES, 2)]; // agua a medias
    expect(scheduleFor(items, LUNES, comps)).toEqual({ programados: 3, cumplidos: 1 });
  });

  it('un día sin nada programado da 0 y 0', () => {
    const items = [item({ id: 'e', date: JUEVES })];
    expect(scheduleFor(items, LUNES, [])).toEqual({ programados: 0, cumplidos: 0 });
  });

  it('los cumplidos nunca superan a los programados', () => {
    const items = [item({ id: 'a' }), item({ id: 'b', archived: true })];
    // 'b' está archivado: su completion no puede inflar el numerador.
    const comps = [hecho('a', LUNES), hecho('b', LUNES)];
    const r = scheduleFor(items, LUNES, comps);
    expect(r.cumplidos).toBeLessThanOrEqual(r.programados);
    expect(r).toEqual({ programados: 1, cumplidos: 1 });
  });
});
