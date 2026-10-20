import { DEFAULT_FIELDS, normalizeFields, validateAnswers } from './class-fields';

// Datos que el gym pide al apuntarse a una clase (Oscar, 17 oct).
describe('class-fields', () => {
  it('normalizeFields devuelve los valores por defecto ante basura', () => {
    expect(normalizeFields(null)).toEqual(DEFAULT_FIELDS);
    expect(normalizeFields('x')).toEqual(DEFAULT_FIELDS);
    expect(normalizeFields({ cedula: 'raro', telefono: 7 })).toEqual(DEFAULT_FIELDS);
  });

  it('normalizeFields limita y limpia las preguntas propias', () => {
    const custom = Array.from({ length: 9 }, (_, i) => ({ id: `q${i}`, label: `  Pregunta ${i}  `, mode: 'required' }));
    const f = normalizeFields({ custom: [{ id: 'x', label: '   ', mode: 'optional' }, ...custom] });
    expect(f.custom).toHaveLength(5); // máximo 5; la vacía se descarta
    expect(f.custom[0].label).toBe('Pregunta 0');
    expect(f.custom.every((c) => c.mode === 'required')).toBe(true);
  });

  it('exige los campos obligatorios y reporta cuál falta', () => {
    const f = normalizeFields({ cedula: 'required', telefono: 'optional' });
    expect(validateAnswers(f, { telefono: '8888 0000' })).toEqual({ missing: 'cedula' });
    expect(validateAnswers(f, { cedula: '   ' })).toEqual({ missing: 'cedula' });
    expect(validateAnswers(f, { cedula: '1 1234 5678' })).toEqual({ answers: { cedula: '1 1234 5678' } });
  });

  it('ignora lo que el gym NO pidió y recorta el largo', () => {
    const f = normalizeFields({ cedula: 'off', telefono: 'optional', nota: 'optional' });
    const r = validateAnswers(f, { cedula: '123', telefono: '8888', nota: 'x'.repeat(999), nivel: 'avanzado' });
    expect(r).toEqual({ answers: { telefono: '8888', nota: 'x'.repeat(300) } });
  });

  it('valida el nivel y las preguntas propias obligatorias', () => {
    const f = normalizeFields({ nivel: 'required', custom: [{ id: 'enterado', label: '¿Cómo se enteró?', mode: 'required' }] });
    expect(validateAnswers(f, { nivel: 'dios', custom: { enterado: 'x' } })).toEqual({ missing: 'nivel' });
    expect(validateAnswers(f, { nivel: 'intermedio' })).toEqual({ missing: '¿Cómo se enteró?' });
    expect(validateAnswers(f, { nivel: 'intermedio', custom: { enterado: 'Por el gym', otra: 'no' } })).toEqual({
      answers: { nivel: 'intermedio', custom: { enterado: 'Por el gym' } },
    });
  });
});
