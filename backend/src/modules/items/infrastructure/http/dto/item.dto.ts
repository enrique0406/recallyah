import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class HabitTargetDto {
  @IsIn(['daily', 'days_per_week', 'specific_days'])
  type!: 'daily' | 'days_per_week' | 'specific_days';

  @IsOptional()
  @IsInt()
  @Min(1)
  count?: number;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];
}

export class CreateItemDto {
  // El cliente (local-first) genera el id y createdAt; el server los respeta.
  @IsOptional()
  @IsString()
  @MaxLength(64)
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  createdAt?: string;

  @IsString()
  @MaxLength(2000)
  text!: string;

  @IsOptional()
  @Matches(TIME_RE, { message: 'startTime debe ser HH:mm' })
  startTime?: string;

  @IsOptional()
  @Matches(TIME_RE, { message: 'endTime debe ser HH:mm' })
  endTime?: string;

  @IsOptional()
  @Matches(TIME_RE, { message: 'reminderTime debe ser HH:mm' })
  reminderTime?: string;

  // Evento de fecha fija (solo calendario). "YYYY-MM-DD". null = rutina/hábito.
  @IsOptional()
  @Matches(DATE_RE, { message: 'date debe ser YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tag?: string;

  // Nombres de tags adjuntos (fuente nueva). El cliente manda el Item completo,
  // pero los tags se persisten por el endpoint dedicado PUT /items/:id/tags; acá
  // se acepta para no rechazar el payload (forbidNonWhitelisted) y el mapper lo ignora.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @IsOptional()
  @IsBoolean()
  isHabit?: boolean;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => HabitTargetDto)
  target?: HabitTargetDto | null;

  // Minutos por repetición. null = sin cronómetro. El móvil lo manda al crear;
  // sin este campo forbidNonWhitelisted responde 400.
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(180)
  repDurationMin?: number | null;
}

// Patch parcial (PATCH): mismos campos pero todos opcionales, incluido text.
export class UpdateItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  text?: string;

  @IsOptional()
  @Matches(TIME_RE, { message: 'startTime debe ser HH:mm' })
  startTime?: string;

  @IsOptional()
  @Matches(TIME_RE, { message: 'endTime debe ser HH:mm' })
  endTime?: string;

  @IsOptional()
  @Matches(TIME_RE, { message: 'reminderTime debe ser HH:mm' })
  reminderTime?: string;

  @IsOptional()
  @Matches(DATE_RE, { message: 'date debe ser YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tag?: string;

  // Ver nota en CreateItemDto: aceptado pero ignorado por el mapper (los tags se
  // setean por PUT /items/:id/tags). Está acá porque el cliente manda el Item completo.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @IsOptional()
  @IsBoolean()
  isHabit?: boolean;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => HabitTargetDto)
  target?: HabitTargetDto | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(180)
  repDurationMin?: number | null;
}

export class ReorderDto {
  @IsArray()
  @ArrayMaxSize(2000)
  @IsString({ each: true })
  orderedIds!: string[];
}

// Reemplaza el set de tags del item (los nombres seleccionados se resuelven a
// ids en el cliente; acá llegan como tagIds).
export class SetItemTagsDto {
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  tagIds!: string[];
}
