// Datos que el gimnasio le pide a quien se apunta a una clase (Oscar, 17 oct).
// Nombre y correo salen siempre de la cuenta; el resto lo decide el gym.

export type FieldMode = 'off' | 'optional' | 'required';
export const FIXED_KEYS = ['cedula', 'telefono', 'nivel', 'nota'] as const;
export type FixedKey = (typeof FIXED_KEYS)[number];

export interface CustomField {
  id: string;
  label: string;
  mode: 'optional' | 'required';
}

export interface ClassFields {
  cedula: FieldMode;
  telefono: FieldMode;
  nivel: FieldMode;
  nota: FieldMode;
  acompanante: boolean;
  custom: CustomField[];
}

export const DEFAULT_FIELDS: ClassFields = {
  cedula: 'off',
  telefono: 'optional',
  nivel: 'off',
  nota: 'off',
  acompanante: false,
  custom: [],
};

export const NIVELES = ['principiante', 'intermedio', 'avanzado'] as const;
const MODES: readonly string[] = ['off', 'optional', 'required'];
const MAX_CUSTOM = 5;

/** Acepta cualquier JSON guardado/recibido y devuelve una configuración válida. */
export function normalizeFields(raw: unknown): ClassFields {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode = (v: unknown, fallback: FieldMode): FieldMode => (typeof v === 'string' && MODES.includes(v) ? (v as FieldMode) : fallback);
  const custom: CustomField[] = [];
  if (Array.isArray(r.custom)) {
    for (const c of r.custom) {
      if (custom.length >= MAX_CUSTOM) break; // el tope cuenta solo las preguntas válidas
      const o = c as Record<string, unknown>;
      const label = typeof o?.label === 'string' ? o.label.trim().slice(0, 100) : '';
      if (!label) continue;
      const id = typeof o.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(o.id) ? o.id : `c${custom.length + 1}`;
      if (custom.some((x) => x.id === id)) continue;
      custom.push({ id, label, mode: o.mode === 'required' ? 'required' : 'optional' });
    }
  }
  return {
    cedula: mode(r.cedula, DEFAULT_FIELDS.cedula),
    telefono: mode(r.telefono, DEFAULT_FIELDS.telefono),
    nivel: mode(r.nivel, DEFAULT_FIELDS.nivel),
    nota: mode(r.nota, DEFAULT_FIELDS.nota),
    acompanante: r.acompanante === true,
    custom,
  };
}

export interface ClassAnswers {
  cedula?: string;
  telefono?: string;
  nivel?: string;
  nota?: string;
  custom?: Record<string, string>;
}

const clean = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim().slice(0, max);
  return t || undefined;
};

/**
 * Valida y limpia lo que mandó la app contra lo que el gym pide. Devuelve las
 * respuestas limpias, o el nombre del primer campo obligatorio que falta.
 */
export function validateAnswers(fields: ClassFields, raw: unknown): { answers: ClassAnswers } | { missing: string } {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const answers: ClassAnswers = {};
  const limits: Record<FixedKey, number> = { cedula: 30, telefono: 30, nivel: 20, nota: 300 };
  for (const k of FIXED_KEYS) {
    if (fields[k] === 'off') continue;
    let v = clean(r[k], limits[k]);
    if (k === 'nivel' && v && !(NIVELES as readonly string[]).includes(v)) v = undefined;
    if (!v && fields[k] === 'required') return { missing: k };
    if (v) answers[k] = v;
  }
  const given = (r.custom && typeof r.custom === 'object' ? r.custom : {}) as Record<string, unknown>;
  const custom: Record<string, string> = {};
  for (const c of fields.custom) {
    const v = clean(given[c.id], 200);
    if (!v && c.mode === 'required') return { missing: c.label };
    if (v) custom[c.id] = v;
  }
  if (Object.keys(custom).length) answers.custom = custom;
  return { answers };
}
