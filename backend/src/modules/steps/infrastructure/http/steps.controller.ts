import { Body, Controller, Delete, HttpCode, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { RoutineStepsService } from '../../application/routine-steps.service';

// Campos de un mini hábito, como un ejercicio de gimnasio. `null` borra el campo.
class StepFieldsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  sets?: number;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(500)
  reps?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(7200)
  durationSec?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(1000)
  weightKg?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(900)
  restSec?: number | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(300)
  note?: string | null;
}

class CreateStepDto extends StepFieldsDto {
  // Id generado por el cliente (igual que los items): permite crear offline y
  // reintentar sin duplicar.
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  text!: string;
}

class UpdateStepDto extends StepFieldsDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  text?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}

class ReorderStepsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  orderedIds!: string[];
}

class SetStepCountDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  day!: string;

  // Series hechas ese día (0 = desmarcar).
  @IsInt()
  @Min(0)
  @Max(20)
  count!: number;
}

// Mini hábitos de una rutina.
@UseGuards(JwtAuthGuard)
@Controller()
export class StepsController {
  constructor(private readonly steps: RoutineStepsService) {}

  @Post('items/:itemId/steps')
  create(@CurrentUser() user: AuthUser, @Param('itemId') itemId: string, @Body() dto: CreateStepDto) {
    const { id, ...input } = dto;
    return this.steps.create(user.userId, itemId, input, id);
  }

  @Patch('items/:itemId/steps/reorder')
  async reorder(@CurrentUser() user: AuthUser, @Param('itemId') itemId: string, @Body() dto: ReorderStepsDto) {
    await this.steps.reorder(user.userId, itemId, dto.orderedIds);
    return { ok: true };
  }

  @Patch('steps/:id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateStepDto) {
    return this.steps.update(user.userId, id, dto);
  }

  @Delete('steps/:id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.steps.remove(user.userId, id);
    return { ok: true };
  }

  @Put('steps/:id/count')
  @HttpCode(200)
  setCount(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: SetStepCountDto) {
    return this.steps.setCount(user.userId, id, dto.day, dto.count);
  }
}
