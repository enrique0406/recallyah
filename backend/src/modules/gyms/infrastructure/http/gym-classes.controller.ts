import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { GymClassesService } from '../../application/gym-classes.service';
import { CurrentGym, GymGuard, GymPerm, type GymContext } from './gym.guard';

export class ClassDto {
  @IsString()
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  routineId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  instructor?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string | null;

  /** ISO con zona (el panel manda la hora local del gym convertida). */
  @IsISO8601()
  startsAt!: string;

  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(480)
  durationMin!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2000)
  capacity?: number | null;

  @IsIn(['all', 'selected'])
  audience!: 'all' | 'selected';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2000)
  @IsUUID('all', { each: true })
  memberIds?: string[];

  /** Ajuste de datos solo para esta clase. */
  @IsOptional()
  @IsObject()
  fields?: Record<string, unknown>;

  /** true = publicar y avisar ya; false = borrador. Solo al crear. */
  @IsOptional()
  @IsBoolean()
  publish?: boolean;
}

export class ListQueryDto {
  @IsOptional()
  @IsIn(['upcoming', 'past'])
  scope?: 'upcoming' | 'past';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  branchId?: string;

  /** Rango para el calendario (ISO). */
  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class ResponsesQueryDto {
  @IsOptional()
  @IsIn(['going', 'declined', 'pending'])
  status?: 'going' | 'declined' | 'pending';
}

export class ConfigDto {
  @IsObject()
  fields!: Record<string, unknown>;
}

// Panel: clases del gimnasio. Publicar y ver respuestas lo hace quien puede editar socios.
@Controller('gym/classes')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymClassesController {
  constructor(private readonly classes: GymClassesService) {}

  @Get('config')
  @GymPerm('members:read')
  config(@CurrentGym() gym: GymContext) {
    return this.classes.getConfig(gym);
  }

  @Put('config')
  @GymPerm('members:write')
  saveConfig(@CurrentGym() gym: GymContext, @Body() dto: ConfigDto) {
    return this.classes.saveConfig(gym, dto.fields);
  }

  @Get('audience')
  @GymPerm('members:read')
  audience(@CurrentGym() gym: GymContext) {
    return this.classes.audience(gym);
  }

  @Get()
  @GymPerm('members:read')
  list(@CurrentGym() gym: GymContext, @Query() q: ListQueryDto) {
    return this.classes.list(gym, q.scope ?? 'upcoming', q.branchId || undefined, q.from && q.to ? { from: new Date(q.from), to: new Date(q.to) } : undefined);
  }

  @Post()
  @GymPerm('members:write')
  create(@CurrentGym() gym: GymContext, @Body() dto: ClassDto) {
    return this.classes.create(gym, dto, dto.publish === true);
  }

  @Get(':id')
  @GymPerm('members:read')
  get(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.classes.get(gym, id);
  }

  @Patch(':id')
  @GymPerm('members:write')
  update(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ClassDto) {
    return this.classes.update(gym, id, dto);
  }

  @Post(':id/publish')
  @GymPerm('members:write')
  @HttpCode(200)
  publish(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.classes.publish(gym, id);
  }

  @Post(':id/cancel')
  @GymPerm('members:write')
  @HttpCode(200)
  cancel(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.classes.cancel(gym, id);
  }

  @Post(':id/remind')
  @GymPerm('members:write')
  @HttpCode(200)
  remind(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.classes.remind(gym, id);
  }

  @Get(':id/responses')
  @GymPerm('members:read')
  responses(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string, @Query() q: ResponsesQueryDto) {
    return this.classes.responses(gym, id, q.status ?? 'going');
  }

  @Delete(':id')
  @GymPerm('members:write')
  remove(@CurrentGym() gym: GymContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.classes.remove(gym, id);
  }
}

export class RespondDto {
  @IsIn(['going', 'declined'])
  status!: 'going' | 'declined';

  @IsOptional()
  @IsObject()
  answers?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  companion?: boolean;

  /** 30 | 60 | 1440 minutos antes; null = sin recordatorio. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  reminderMin?: number | null;
}

// App: la persona ve las clases que el gym le envió y responde. Solo pide sesión.
@Controller('gym-classes')
@UseGuards(JwtAuthGuard)
export class AppGymClassesController {
  constructor(private readonly classes: GymClassesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.classes.forUser(user.userId);
  }

  @Post(':id/respond')
  @HttpCode(200)
  respond(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RespondDto) {
    return this.classes.respond(user.userId, id, dto);
  }
}
