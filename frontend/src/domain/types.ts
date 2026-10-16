// Modelo de datos — §4 del SPEC.
// Tipos en inglés; la UI y el copy van en español.

export type ID = string; // uuid
export type ISODate = string; // "2026-06-04T12:30:00Z"
export type DayKey = string; // "2026-06-04" (un cumplimiento máximo por día)
export type Time = string; // "06:30" formato HH:mm 24h
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo ... 6 = sábado

export type HabitTargetType = 'daily' | 'days_per_week' | 'specific_days';

export interface HabitTarget {
  type: HabitTargetType;
  count?: number; // para days_per_week (ej. 3)
  days?: Weekday[]; // para specific_days
}

// Unifica bloques de rutina Y hábitos.
export interface Item {
  id: ID;
  text: string; // "Ir al gym"
  startTime?: Time; // hora de inicio; si está → entra en la lente Horario
  endTime?: Time; // hora de fin (opcional)
  reminderTime?: Time; // hora a la que recordar/avisar (opcional)
  date?: DayKey; // "2026-06-25" → EVENTO de fecha fija (solo calendario). Sin date = rutina/hábito proyectado por weekday.
  days?: Weekday[]; // si está → entra en la lente Semanal
  tag?: string; // "salud" (sin el #). Primitivo de organización (LEGADO).
  tags?: string[]; // nombres de tag adjuntos (vía item_tags). Fuente nueva.
  isHabit: boolean; // ascendido a hábito (rastrea racha)
  target?: HabitTarget; // solo si isHabit
  order: number; // orden manual (drag)
  createdAt: ISODate;
  archived: boolean; // soft delete / "pausar"
  // Congelado por el plan (downgrade Pro → Free): se ve pero no se completa ni edita.
  frozen?: boolean;
  // Minutos del cronómetro por repetición (igual que la app). Con valor, completar
  // abre el cronómetro en vez de marcar directo.
  repDurationMin?: number | null;
}

// Mini hábito de una RUTINA (Oscar, oct 2026), como un ejercicio de gimnasio:
//   series × repeticiones (3 × 12) · series × tiempo (3 × 30 s) · check simple
//   (1 serie sin reps ni tiempo); peso y descanso opcionales. Se ve en la
//   pantalla de la rutina. Vive aparte de los items (tabla routine_steps).
export interface RoutineStep {
  id: ID;
  itemId: ID; // la rutina
  text: string;
  order: number;
  sets: number;
  reps: number | null;
  durationSec: number | null;
  weightKg: number | null;
  restSec: number | null;
  note: string | null;
}

export type StepFields = Partial<Omit<RoutineStep, 'id' | 'itemId' | 'order'>>;

// Series hechas de un mini hábito un día. Completo = count >= sets.
export interface StepCompletion {
  stepId: ID;
  day: DayKey;
  count: number;
}

// Tipo de elemento según sus datos: evento = fecha fija, hábito = isHabit, rutina = el resto.
export type ItemKind = 'routine' | 'habit' | 'event';
export function itemKind(it: Pick<Item, 'date' | 'isHabit'>): ItemKind {
  if (it.date) return 'event';
  return it.isHabit ? 'habit' : 'routine';
}

// Un registro por (item, día). Sirve para "palomeé el bloque de hoy"
// y para la racha del hábito.
export interface Completion {
  id: ID;
  itemId: ID;
  day: DayKey;
  count: number; // veces hechas ese día (hábitos con varias veces/día; normal = 1)
  timerEndsAt?: string; // cronómetro en curso (ISO); sin valor = no hay sesión
}

export interface Note {
  id: ID;
  body: string; // markdown-lite
  tag?: string;
  pinned: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

// Etiqueta del PLAN GRATIS: nombre + color. Fuente de verdad en el server
// (tabla tags); el id lo genera el cliente (local-first, igual que Item).
export interface Tag {
  id: ID;
  name: string; // sin '#', minúsculas
  color: string; // hex de la paleta
  // Skin equipado (solo móvil). La web lo ignora (renderiza color plano), pero lo
  // tipa para no perderlo al leer/escribir el tag.
  skinId?: string | null;
}

// ---------------------------------------------------------------------------
// Mascota (gecko de racha) — versión SIMPLE: huevo → incubación → nacimiento →
// gecko en idle. Sin puntos/fases avanzadas todavía.
// ---------------------------------------------------------------------------

// Tipos de gecko. Una vez nacido NO cambia nunca.
// 'duende' es un cuarto personaje en prueba visual (no entra a la progresión
// real ni a la tienda todavía — ver GeckoCollectionSheet).
export type GeckoType = 'princesa' | 'mago' | 'ninja' | 'duende';

// Género del perfil (sesga el tipo al nacer). Hoy el perfil NO lo guarda; el
// helper de selección reparte parejo cuando no hay dato. Campo previsto para
// cuando se agregue al perfil.
export type Gender = 'f' | 'm';

// Estado mínimo de la mascota persistido en el snapshot.
// `díasIncubados` NO se guarda: se deriva en vivo de las Completions (a prueba
// de fallos, sin riesgo de desincronización). Lo único que debe persistir es
// el latch `eclosionado` y la identidad del gecko ya nacido.
export interface PetState {
  eclosionado: boolean; // latch: una vez true, no vuelve a false
  tipo: GeckoType | null; // null hasta nacer; luego inmutable
  fase: number; // 0 = aún en huevo; 1 al nacer
  nacidoEl: ISODate | null; // timestamp de eclosión
  puntos: number; // RESERVADO para la próxima etapa; sin uso aún
}

// Las 4 lentes derivadas de time/days (§4). NO es un campo guardado.
export type Lens = 'libre' | 'horario' | 'semanal' | 'agenda';

// Pills de la pantalla Rutinas (§6.1).
export type RoutineFilter = 'hoy' | 'semana' | 'horario' | 'libre';
