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
  ValidateNested,
} from 'class-validator';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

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
  id?: string;

  @IsOptional()
  @IsString()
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

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];

  @IsOptional()
  @IsString()
  tag?: string;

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
  @IsInt()
  @Min(1)
  @Max(180)
  repDurationMin?: number | null;
}

// Patch parcial (PATCH): mismos campos pero todos opcionales, incluido text.
export class UpdateItemDto {
  @IsOptional()
  @IsString()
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
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days?: number[];

  @IsOptional()
  @IsString()
  tag?: string;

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
  @IsInt()
  @Min(1)
  @Max(180)
  repDurationMin?: number | null;
}

export class CreateItemsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CreateItemDto)
  items!: CreateItemDto[];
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
