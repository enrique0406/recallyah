import { z } from "zod";
import { onboardingProfileSchema } from "./onboarding";

// Dominio REAL de Recallyah + snapshot de lectura de GET /api/data.
// Espejo de la forma que serializa el backend (get-snapshot.use-case → SnapshotDto)
// y de frontend/src/domain/types.ts. Reglas de serialización del snapshot:
//   - opcionales AUSENTES (undefined), no null → `.optional()`.
//   - nullables explícitos (pet.tipo, pet.nacidoEl) → `.nullable()`.
//   - fechas-hora en ISO 8601 con Z (Date.toISOString()); días en "YYYY-MM-DD".
// Los objetos hacen "strip" de claves desconocidas (default de Zod): tolerante a
// que el backend agregue campos nuevos sin romper la validación.

// --- Primitivos del dominio ---

// 0 = domingo … 6 = sábado.
export const weekdaySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);
export type Weekday = z.infer<typeof weekdaySchema>;

// "HH:mm" 24h. El backend ya validó el patrón al escribir; al validar respuestas
// no re-chequeamos el formato para no rechazar datos válidos.
export const timeSchema = z.string();

// Clave de día: "YYYY-MM-DD".
export const dayKeySchema = z.iso.date();

// Timestamp ISO 8601 con Z (Date.prototype.toISOString()).
export const isoDateTimeSchema = z.iso.datetime();

export const habitTargetTypeSchema = z.enum([
  "daily",
  "days_per_week",
  "specific_days",
]);
export type HabitTargetType = z.infer<typeof habitTargetTypeSchema>;

export const habitTargetSchema = z.object({
  type: habitTargetTypeSchema,
  count: z.number().int().optional(), // para days_per_week
  days: z.array(weekdaySchema).optional(), // para specific_days
});
export type HabitTarget = z.infer<typeof habitTargetSchema>;

// --- Entidades ---

// Item: unifica bloques de rutina y hábitos. Forma EXACTA de toItemDto:
// `tags` SIEMPRE presente ([] si ninguno); el resto de opcionales, ausentes.
export const itemSchema = z.object({
  id: z.string(),
  text: z.string(),
  // Viene de la rutina de un gimnasio: solo el gimnasio la puede cambiar (la persona la ve y la marca).
  fromGym: z.boolean().optional(),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
  reminderTime: timeSchema.optional(),
  days: z.array(weekdaySchema).optional(),
  date: dayKeySchema.optional(), // fecha fija "YYYY-MM-DD" → evento de calendario
  tag: z.string().optional(), // tag singular (LEGADO)
  isHabit: z.boolean(),
  order: z.number(),
  archived: z.boolean(),
  // Congelado por el plan gratis (exceso al bajar de Pro). Se ve y conserva todo
  // su historial, pero no se puede completar ni editar. Default false: un backend
  // viejo que no lo mande no debe congelarle los items a nadie.
  frozen: z.boolean().optional().default(false),
  createdAt: isoDateTimeSchema,
  target: habitTargetSchema.optional(), // solo si isHabit
  // Minutos de cada repetición. Ausente = completación normal (sin cronómetro).
  repDurationMin: z.number().int().min(1).optional(),
  tags: z.array(z.string()), // nombres de tag adjuntos (item_tags)
});
export type Item = z.infer<typeof itemSchema>;

// Completion: un registro por (item, día). En el snapshot llega recortado a
// {id, itemId, day, count, timerEndsAt?} (sin userId ni completedAt).
export const completionSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  day: dayKeySchema,
  // Backend viejo no mandaba count: una fila existente cuenta como 1.
  count: z.number().int().min(0).optional().default(1),
  // Cronómetro en curso (ISO). Ausente = no hay sesión corriendo.
  timerEndsAt: isoDateTimeSchema.optional().nullable(),
});
export type Completion = z.infer<typeof completionSchema>;

// Note: nota libre (markdown-lite).
export const noteSchema = z.object({
  id: z.string(),
  body: z.string(),
  tag: z.string().optional(),
  pinned: z.boolean(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Note = z.infer<typeof noteSchema>;

// Tag: etiqueta del plan gratis (nombre normalizado + color hex de la paleta).
// `skinId`: skin equipado (id del catálogo de skins), o null/ausente = solo color.
export const tagSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  skinId: z.string().nullish(),
});
export type Tag = z.infer<typeof tagSchema>;

// Mascota (gecko de racha). El tipo es null hasta nacer; `nacidoEl` null hasta
// eclosionar.
export const geckoTypeSchema = z.enum(["princesa", "mago", "ninja"]);
export type GeckoType = z.infer<typeof geckoTypeSchema>;

export const petSchema = z.object({
  eclosionado: z.boolean(),
  tipo: geckoTypeSchema.nullable(),
  fase: z.number().int(), // 0 = huevo; 1 al nacer
  nacidoEl: isoDateTimeSchema.nullable(),
  puntos: z.number().int(), // RESERVADO; sin uso aún
});
export type Pet = z.infer<typeof petSchema>;

// Mini hábito de una RUTINA (oct 2026), como un ejercicio de gimnasio:
// series × repeticiones, series × tiempo o check simple; peso y descanso opcionales.
export const routineStepSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  text: z.string(),
  order: z.number().int(),
  sets: z.number().int(),
  reps: z.number().int().nullable(),
  durationSec: z.number().int().nullable(),
  weightKg: z.number().nullable(),
  restSec: z.number().int().nullable(),
  note: z.string().nullable(),
  // v2: cómo se hace el ejercicio. Los pone el gimnasio (links); opcionales para no
  // romper snapshots de servidores que aún no los mandan.
  mediaUrl: z.string().nullable().optional(),
  youtubeUrl: z.string().nullable().optional(),
});
export type RoutineStep = z.infer<typeof routineStepSchema>;

// Series hechas de un mini hábito un día. Completo = count >= sets.
export const stepCompletionSchema = z.object({
  stepId: z.string(),
  day: dayKeySchema,
  count: z.number().int(),
});
export type StepCompletion = z.infer<typeof stepCompletionSchema>;

// --- Snapshot completo de GET /api/data ---
export const dataSnapshotSchema = z.object({
  items: z.array(itemSchema),
  completions: z.array(completionSchema),
  notes: z.array(noteSchema),
  pet: petSchema,
  appDays: z.array(dayKeySchema), // días con la app abierta ("YYYY-MM-DD")
  tags: z.array(tagSchema),
  onboardingProfile: onboardingProfileSchema.nullable().optional(),
  // Opcionales: un backend viejo no los manda.
  steps: z.array(routineStepSchema).optional().default([]),
  stepCompletions: z.array(stepCompletionSchema).optional().default([]),
  // Días de racha salvados (protector, video o pago): cuentan para la racha.
  streakSaves: z.array(dayKeySchema).optional().default([]),
});
export type DataSnapshot = z.infer<typeof dataSnapshotSchema>;

// --- POST /api/app-days/touch ---
export const appDaysResponseSchema = z.object({
  appDays: z.array(dayKeySchema),
});
