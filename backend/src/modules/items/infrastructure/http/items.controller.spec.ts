import { toItemData } from './items.controller';
import type { CreateItemDto, UpdateItemDto } from './dto/item.dto';

// Regresión: `toItemData` perdía `dto.date`, así que un evento de calendario
// (creado con date="YYYY-MM-DD") se guardaba como rutina (date=NULL) y no se
// anclaba a su día. El mapper de persistencia siempre supo escribir la columna;
// el agujero estaba en este mapeo DTO→dominio.
describe('toItemData — mapea la fecha del evento', () => {
  it('conserva `date` al crear un evento de fecha fija', () => {
    const dto: CreateItemDto = { text: 'Cita con el dentista', date: '2026-07-17', startTime: '15:00' };

    expect(toItemData(dto).date).toBe('2026-07-17');
  });

  it('conserva `date` en un PATCH', () => {
    const dto: UpdateItemDto = { date: '2026-07-18' };

    expect(toItemData(dto).date).toBe('2026-07-18');
  });

  it('deja `date` como undefined cuando el DTO no lo trae (PATCH no la toca)', () => {
    const dto: UpdateItemDto = { text: 'solo cambio el texto' };

    expect(toItemData(dto).date).toBeUndefined();
  });
});
