import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsObject,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { GymMuscleGroup, GymQuestionType, GymRoutineLevel, GymStaffRole } from '@prisma/client';

// Permisos que el dueño puede otorgar una por una.
const PERMISSION_KEYS = ['members:write', 'members:delete', 'payments', 'routines', 'measurements', 'plans:write', 'gym:edit', 'staff:write'];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MSG = 'Fecha con formato AAAA-MM-DD';

// ── Socios ───────────────────────────────────────────────────────────────────

export class MemberListQueryDto {
  @IsOptional()
  @IsIn(['all', 'ok', 'soon', 'overdue', 'noroutine', 'left', 'review'])
  filter?: 'all' | 'ok' | 'soon' | 'overdue' | 'noroutine' | 'left' | 'review';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string;
}

/** Primera medición que se anota al registrar a un cliente con InBody. */
export class FirstMeasurementDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(10)
  @Max(400)
  weightKg?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(80)
  bodyFatPct?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(5)
  @Max(200)
  muscleMassKg?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(60)
  visceralFat?: number | null;
}

export class MemberDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail({}, { message: 'Correo inválido' })
  @MaxLength(191)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MSG })
  birthDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  idNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  planId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  emergencyName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  emergencyPhone?: string | null;

  @Matches(DAY, { message: DAY_MSG })
  startDate!: string;

  @Matches(DAY, { message: DAY_MSG })
  dueDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;

  @IsOptional()
  inbody?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(52)
  inbodyEveryWeeks?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  goal?: string | null;

  @IsOptional()
  @IsInt()
  @Min(80)
  @Max(250)
  heightCm?: number | null;

  /** Solo al crear: el primer registro de peso, grasa, músculo. */
  @IsOptional()
  @ValidateNested()
  @Type(() => FirstMeasurementDto)
  firstMeasurement?: FirstMeasurementDto;
}

// ── Ejercicios y rutinas ─────────────────────────────────────────────────────

export class ExerciseDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsIn(Object.values(GymMuscleGroup))
  muscleGroup!: GymMuscleGroup;

  @IsOptional()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true }, { message: 'El enlace debe empezar con https://' })
  @MaxLength(1024)
  mediaUrl?: string | null;

  @IsOptional()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true }, { message: 'El enlace de YouTube debe empezar con https://' })
  @MaxLength(512)
  youtubeUrl?: string | null;
}

export class ImportExercisesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  rows!: Array<{ name?: unknown; muscleGroup?: unknown; mediaUrl?: unknown }>;
}

export class RoutineExerciseDto {
  @IsString()
  @MaxLength(64)
  exerciseId!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  sets!: number;

  @IsInt()
  @Min(1)
  @Max(200)
  reps!: number;

  @IsInt()
  @Min(0)
  @Max(900)
  restSec!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class RoutineBlockDto {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];

  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => RoutineExerciseDto)
  exercises!: RoutineExerciseDto[];
}

export class RoutineDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsIn(['LEGS', 'CHEST', 'BACK', 'ARMS', 'FULL_BODY'])
  focus?: GymMuscleGroup | null;

  @IsOptional()
  @IsIn(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'])
  level?: GymRoutineLevel | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string | null;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => RoutineBlockDto)
  blocks!: RoutineBlockDto[];
}

export class AssignDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsString({ each: true })
  memberIds!: string[];

  /** Desde cuándo empieza la rutina; por defecto, hoy. */
  @IsOptional()
  @Matches(DAY, { message: DAY_MSG })
  startDate?: string;

  /** Confirmar que se repita una rutina que el cliente ya tiene. */
  @IsOptional()
  confirmDuplicates?: boolean;
}

// ── Cuestionario y medidas ───────────────────────────────────────────────────

export class QuestionDto {
  @IsString()
  @MinLength(2)
  @MaxLength(300)
  text!: string;

  @IsIn(Object.values(GymQuestionType))
  type!: GymQuestionType;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  options?: string[] | null;
}

export class ReorderDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  ids!: string[];
}

export class AnswerDto {
  @IsString()
  @MaxLength(64)
  questionId!: string;

  @IsString()
  @MaxLength(2000)
  value!: string;
}

export class AnswersDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers!: AnswerDto[];
}

export class MeasurementDto {
  @Matches(DAY, { message: DAY_MSG })
  date!: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(10)
  @Max(400)
  weightKg?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(80)
  bodyFatPct?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(5)
  @Max(200)
  muscleMassKg?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(8)
  @Max(80)
  bmi?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(60)
  visceralFat?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

// ── Mi gimnasio ──────────────────────────────────────────────────────────────

export class GymInfoDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ownerName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ownerPhone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  managerName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  managerPhone?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  monthlyFee?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  @MaxLength(191)
  email?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/, { message: 'País de 2 letras' })
  country?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{3}$/, { message: 'Moneda de 3 letras' })
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  timezone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  hours?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoUrl?: string | null;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'Color con formato hex, ej. #8e2f4b' })
  color?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  @MaxLength(191)
  ownerEmail?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  @MaxLength(191)
  managerEmail?: string | null;
}

/** Configuración del gym (la puede tocar también el encargado). */
export class GymConfigDto {
  @IsInt()
  @Min(1)
  @Max(30)
  reminderDays!: number;
}

/** Carta de mejora que el gimnasio le manda a Recallyah (Perfil → Solicitudes). */
export class ImprovementDto {
  @IsString()
  @IsIn(['clientes', 'rutinas', 'clases', 'cobros', 'app', 'otro'])
  category!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  message!: string;
}

/** El backoffice marca una carta como leída o atendida. */
export class ImprovementStatusDto {
  @IsString()
  @IsIn(['open', 'read', 'done'])
  status!: string;
}

/** Agregar un integrante al plan compartido (pareja / familiar) de un cliente. */
export class GroupMemberDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  memberId!: string;
}

/** Qué sede imprimió su QR (cada sede lo marca por separado). */
export class MarkQrPrintedDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;
}

export class BranchDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  hours?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  managerName?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Correo de la sede inválido' })
  @MaxLength(191)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsapp?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reference?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  services?: string[] | null;

  @IsOptional()
  @IsObject()
  schedule?: Record<string, unknown> | null;

  @IsOptional()
  active?: boolean;
}

export class PlanDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsIn(['DAY', 'MONTHLY', 'QUARTERLY', 'YEARLY'])
  duration!: 'DAY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  price!: number;

  @IsOptional()
  @IsIn(['individual', 'pareja', 'familiar', 'estudiante', 'otro'])
  kind?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  offerPrice?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  offerUntil?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string | null;

  @IsOptional()
  active?: boolean;
}

export class ImportMembersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  rows!: Array<Record<string, unknown>>;

  @IsOptional()
  dryRun?: boolean;

  /** Sede a la que entran todos los clientes del archivo; sin ella, manda la columna Sede. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string;
}

/** Cuerpo opcional de "Marcar como pagado": el monto en colones. */
export class PayDto {
  /** Contraseña del dueño o de un gerente: sin ella no se confirma el pago. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  password?: string;

  @IsOptional()
  @IsInt({ message: 'El monto debe ser un número entero' })
  @Min(0)
  @Max(10_000_000)
  amount?: number | null;

  /** Efectivo, SINPE, tarjeta…: solo una etiqueta. */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  method?: string | null;
}

export class StaffDto {
  @IsEmail({}, { message: 'Correo inválido' })
  @MaxLength(191)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string | null;

  @IsIn(Object.values(GymStaffRole))
  role!: GymStaffRole;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string | null;

  @IsOptional()
  @IsArray()
  @IsIn(PERMISSION_KEYS, { each: true })
  permissions?: string[] | null;

  /** Ya le avisamos que pasa el cupo del plan y va a costar extra; igual seguir. */
  @IsOptional()
  confirmExtra?: boolean;
}


export class StaffPermissionsDto {
  @IsArray()
  @IsIn(PERMISSION_KEYS, { each: true })
  permissions!: string[];
}

export class StaffRoleDto {
  @IsIn(Object.values(GymStaffRole))
  role!: GymStaffRole;
}

// ── Backoffice de Recallyah ──────────────────────────────────────────────────

export class AdminCreateGymDto extends GymInfoDto {
  @IsEmail({}, { message: 'Correo del dueño inválido' })
  @MaxLength(191)
  ownerEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}

/** Gimnasio inicial de quien se registra: puede ir vacío; los datos se completan dentro del panel. */
export class CreateOwnGymDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(['CR', 'MX'], { message: 'Por ahora solo Costa Rica y México' })
  country?: string;

  @IsOptional()
  @IsIn(['CRC', 'MXN'], { message: 'Moneda no disponible' })
  currency?: string;
}

export class GymBillingDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Fecha con formato AAAA-MM-DD' })
  paidUntil?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  adminNotes?: string | null;
}

export class BranchPlanDto {
  @IsIn(['S', 'M', 'L'], { message: 'Plan no válido' })
  plan!: 'S' | 'M' | 'L';
}

export class FounderDto {
  @IsBoolean()
  founder!: boolean;
}
