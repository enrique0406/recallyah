import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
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
import { GymMuscleGroup, GymQuestionType, GymStaffRole } from '@prisma/client';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MSG = 'Fecha con formato AAAA-MM-DD';

// ── Socios ───────────────────────────────────────────────────────────────────

export class MemberListQueryDto {
  @IsOptional()
  @IsIn(['all', 'ok', 'soon', 'overdue', 'noroutine', 'left'])
  filter?: 'all' | 'ok' | 'soon' | 'overdue' | 'noroutine' | 'left';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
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
  @MinLength(1)
  @MaxLength(120)
  name!: string;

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
}

/** Cuerpo opcional de "Marcar como pagado": el monto en colones. */
export class PayDto {
  @IsOptional()
  @IsInt({ message: 'El monto debe ser un número entero' })
  @Min(0)
  @Max(10_000_000)
  amount?: number | null;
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
