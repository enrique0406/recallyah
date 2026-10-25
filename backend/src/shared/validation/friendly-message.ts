import { Logger } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

// Traduce los errores de class-validator a UN mensaje en español, para que la
// persona nunca vea texto como "fullName must be longer than or equal to 2
// characters" (ver conversación con Oscar, 24 oct 2026). El detalle técnico
// completo igual se loguea acá (server-side), por si hace falta para depurar.
const logger = new Logger('Validation');

// Nombre del campo (en inglés, como lo escriben los DTOs) → etiqueta en
// español. Solo hace falta para los que SÍ pueden llegarle a la persona
// (nombre, correo, fechas, medidas…); lo que no está acá cae al fallback.
const FIELD_LABELS: Record<string, string> = {
  fullName: 'El nombre',
  name: 'El nombre',
  email: 'El correo',
  phone: 'El teléfono',
  idNumber: 'La cédula',
  branchId: 'La sede',
  planId: 'El plan',
  birthDate: 'La fecha de nacimiento',
  startDate: 'La fecha de inicio',
  dueDate: 'La fecha de vencimiento',
  date: 'La fecha',
  emergencyName: 'El nombre de emergencia',
  emergencyPhone: 'El teléfono de emergencia',
  notes: 'Las notas',
  goal: 'El objetivo',
  heightCm: 'La estatura',
  weightKg: 'El peso',
  bodyFatPct: 'El porcentaje de grasa',
  muscleMassKg: 'La masa muscular',
  visceralFat: 'La grasa visceral',
  bmi: 'El índice de masa corporal',
  inbodyEveryWeeks: 'La frecuencia de medición',
  ownerName: 'El nombre del dueño',
  ownerPhone: 'El teléfono del dueño',
  ownerEmail: 'El correo del dueño',
  managerName: 'El nombre del encargado',
  managerPhone: 'El teléfono del encargado',
  managerEmail: 'El correo del encargado',
  location: 'La ubicación',
  hours: 'El horario',
  logoUrl: 'El logo',
  color: 'El color',
  monthlyFee: 'La mensualidad',
  country: 'El país',
  currency: 'La moneda',
  timezone: 'La zona horaria',
  address: 'La dirección',
  whatsapp: 'El WhatsApp',
  reference: 'La referencia',
  price: 'El precio',
  duration: 'La duración',
  amount: 'El monto',
  method: 'El método',
  password: 'La contraseña',
  text: 'El texto',
  mediaUrl: 'El enlace del video',
  muscleGroup: 'El grupo muscular',
  sets: 'Las series',
  reps: 'Las repeticiones',
  restSec: 'El descanso',
  note: 'La nota',
};

// Convierte "firstMeasurement.muscleMassKg" en "La masa muscular" (toma el
// último tramo de la ruta anidada; el contexto del padre no suele hacer
// falta para entender a qué se refiere).
function labelOf(propertyPath: string): string {
  const last = propertyPath.split('.').pop() ?? propertyPath;
  if (FIELD_LABELS[last]) return FIELD_LABELS[last];
  // Fallback: humaniza camelCase ("someField" → "algún field") — no es
  // español perfecto, pero ya no es la frase técnica completa en inglés.
  const spaced = last.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return `El campo "${spaced}"`;
}

const NUM = (msg: string): string => msg.match(/-?\d+(\.\d+)?/)?.[0] ?? '';

// Un mensaje "default" de class-validator SIEMPRE repite el nombre técnico
// del campo seguido de "must"/"should" — los mensajes a mano (ya en español,
// como "Correo inválido") nunca calzan ese patrón, así que se dejan pasar
// intactos: ESTE chequeo es lo que evita traducir dos veces lo que ya estaba
// bien.
const IS_DEFAULT_MESSAGE = /\bmust\b|\bshould not be empty\b|\bshould not exist\b/;

function translateOne(propertyPath: string, raw: string): string {
  if (!IS_DEFAULT_MESSAGE.test(raw)) return raw; // ya era un mensaje a mano, en español
  const label = labelOf(propertyPath);
  if (/should not be empty/.test(raw)) return `${label} es obligatorio.`;
  if (/must be longer than or equal to/.test(raw)) return `${label} debe tener al menos ${NUM(raw)} caracteres.`;
  if (/must be shorter than or equal to/.test(raw)) return `${label} no puede tener más de ${NUM(raw)} caracteres.`;
  if (/must not be less than/.test(raw)) return `${label} no puede ser menor que ${NUM(raw)}.`;
  if (/must not be greater than/.test(raw)) return `${label} no puede ser mayor que ${NUM(raw)}.`;
  if (/must be a valid enum value|must be one of the following values/.test(raw)) return `${label} no es un valor válido.`;
  if (/must be an email/.test(raw)) return `${label} debe ser un correo válido.`;
  if (/must be a URL address/.test(raw)) return `${label} debe ser un enlace válido.`;
  if (/must be an integer number|must be a number/.test(raw)) return `${label} debe ser un número.`;
  if (/must be a boolean/.test(raw)) return `${label} debe ser sí o no.`;
  if (/must be an array/.test(raw)) return `${label} tiene un formato inválido.`;
  if (/must contain no more than|must contain at least/.test(raw)) return `${label} tiene una cantidad inválida de elementos.`;
  if (/must match/.test(raw)) return `${label} tiene un formato inválido.`;
  return `${label} no es válido.`;
}

// Recorre el árbol de errores (ValidateNested anida en `children`) y junta
// cada propiedad con su ruta completa, ej. "firstMeasurement.muscleMassKg".
function flatten(errors: ValidationError[], prefix = ''): { path: string; messages: string[] }[] {
  const out: { path: string; messages: string[] }[] = [];
  for (const e of errors) {
    const path = prefix ? `${prefix}.${e.property}` : e.property;
    if (e.constraints) out.push({ path, messages: Object.values(e.constraints) });
    if (e.children?.length) out.push(...flatten(e.children, path));
  }
  return out;
}

/** exceptionFactory del ValidationPipe global: un mensaje en español, nunca el técnico crudo. */
export function friendlyValidationMessage(errors: ValidationError[]): string {
  const flat = flatten(errors);
  logger.warn(flat.map((f) => `${f.path}: ${f.messages.join(' | ')}`).join(' ; '));
  if (flat.length === 0) return 'Revise los datos del formulario e intente de nuevo.';
  const first = flat[0];
  return translateOne(first.path, first.messages[0]);
}
