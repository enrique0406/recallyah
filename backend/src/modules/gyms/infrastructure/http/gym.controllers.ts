import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import { localNow } from '../../../../core/domain/tz';
import { can } from '../../domain/permissions';
import { GymMembersService } from '../../application/gym-members.service';
import { GymRoutinesService } from '../../application/gym-routines.service';
import { GymHealthService } from '../../application/gym-health.service';
import { GymSettingsService } from '../../application/gym-settings.service';
import { CurrentGym, GymGuard, GymPerm, type GymContext } from './gym.guard';
import {
  AdminCreateGymDto,
  AnswersDto,
  AssignDto,
  ExerciseDto,
  GymInfoDto,
  MeasurementDto,
  MemberDto,
  MemberListQueryDto,
  PayDto,
  QuestionDto,
  ReorderDto,
  RoutineDto,
  StaffDto,
  StaffRoleDto,
} from './dto/gym.dto';

// Panel del gimnasio. Todo bajo /gym/*, detrás de JwtAuthGuard (sesión de
// Recallyah) + GymGuard (esa sesión es personal del gym del header X-Gym-Id, con
// el permiso que pide la ruta).

/** Antes de elegir gym: a qué gyms tengo acceso. Solo pide sesión. */
@Controller('gym/me')
@UseGuards(JwtAuthGuard)
export class GymMeController {
  constructor(private readonly settings: GymSettingsService) {}

  @Get('gyms')
  myGyms(@CurrentUser() user: AuthUser) {
    return this.settings.myGyms(user.email);
  }
}

@Controller('gym')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymMembersController {
  constructor(private readonly members: GymMembersService) {}

  @Get('home')
  @GymPerm('members:read')
  home(@CurrentGym() gym: GymContext) {
    return this.members.home(gym);
  }

  @Get('members')
  @GymPerm('members:read')
  list(@CurrentGym() gym: GymContext, @Query() q: MemberListQueryDto) {
    return this.members.list(gym, q.filter, q.q);
  }

  @Get('members/:id')
  @GymPerm('members:read')
  async detail(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    const d = await this.members.detail(gym, id);
    // El entrenador no maneja pagos: no ve el historial.
    return can(gym.role, 'payments') ? d : { ...d, payments: [] };
  }

  @Get('members/:id/progress')
  @GymPerm('members:read')
  progress(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.progress(gym, id);
  }

  @Post('members')
  @GymPerm('members:write')
  create(@CurrentGym() gym: GymContext, @Body() dto: MemberDto) {
    return this.members.create(gym, dto);
  }

  @Put('members/:id')
  @GymPerm('members:write')
  update(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: MemberDto) {
    return this.members.update(gym, id, dto);
  }

  @Post('members/:id/pay')
  @GymPerm('payments')
  @HttpCode(200)
  pay(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: PayDto) {
    return this.members.markPaid(gym, id, dto?.amount);
  }

  @Post('payments/:id/undo')
  @GymPerm('payments')
  @HttpCode(200)
  undoPay(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.undoPayment(gym, id);
  }

  @Post('members/:id/leave')
  @GymPerm('members:write')
  @HttpCode(200)
  leave(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.scheduleLeave(gym, id);
  }

  @Delete('members/:id/leave')
  @GymPerm('members:write')
  cancelLeave(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.cancelLeave(gym, id);
  }

  @Delete('members/:id')
  @GymPerm('members:delete')
  remove(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.remove(gym, id);
  }

  @Post('members/:id/restore')
  @GymPerm('members:delete')
  @HttpCode(200)
  restore(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.restore(gym, id);
  }
}

@Controller('gym')
@UseGuards(JwtAuthGuard, GymGuard)
@GymPerm('routines')
export class GymRoutinesController {
  constructor(private readonly routines: GymRoutinesService) {}

  @Get('exercises')
  exercises(@CurrentGym() gym: GymContext) {
    return this.routines.listExercises(gym);
  }

  @Post('exercises')
  createExercise(@CurrentGym() gym: GymContext, @Body() dto: ExerciseDto) {
    return this.routines.createExercise(gym, dto);
  }

  @Put('exercises/:id')
  updateExercise(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: ExerciseDto) {
    return this.routines.updateExercise(gym, id, dto);
  }

  @Delete('exercises/:id')
  removeExercise(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.removeExercise(gym, id);
  }

  @Post('exercises/:id/restore')
  @HttpCode(200)
  restoreExercise(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.restoreExercise(gym, id);
  }

  @Get('routines')
  templates(@CurrentGym() gym: GymContext) {
    return this.routines.listTemplates(gym);
  }

  @Get('routines/:id')
  get(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.get(gym, id);
  }

  @Post('routines')
  create(@CurrentGym() gym: GymContext, @Body() dto: RoutineDto) {
    return this.routines.create(gym, dto);
  }

  @Put('routines/:id')
  replace(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: RoutineDto) {
    return this.routines.replace(gym, id, dto);
  }

  @Post('routines/:id/duplicate')
  duplicate(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.duplicate(gym, id);
  }

  @Delete('routines/:id')
  archive(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.archive(gym, id);
  }

  @Post('routines/:id/restore')
  @HttpCode(200)
  unarchive(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.unarchive(gym, id);
  }

  @Post('routines/:id/assign')
  @HttpCode(200)
  assign(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: AssignDto) {
    return this.routines.assign(gym, id, dto.memberIds);
  }

  @Get('members/:id/routine')
  memberRoutine(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.memberRoutine(gym, id);
  }

  @Delete('members/:id/routine')
  unassign(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.unassign(gym, id);
  }
}

@Controller('gym')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymHealthController {
  constructor(private readonly health: GymHealthService) {}

  @Get('questions')
  @GymPerm('measurements')
  questions(@CurrentGym() gym: GymContext) {
    return this.health.listQuestions(gym);
  }

  @Post('questions')
  @GymPerm('settings')
  createQuestion(@CurrentGym() gym: GymContext, @Body() dto: QuestionDto) {
    return this.health.createQuestion(gym, dto);
  }

  @Put('questions/:id')
  @GymPerm('settings')
  updateQuestion(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: QuestionDto) {
    return this.health.updateQuestion(gym, id, dto);
  }

  @Delete('questions/:id')
  @GymPerm('settings')
  archiveQuestion(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.health.archiveQuestion(gym, id);
  }

  @Post('questions/:id/restore')
  @GymPerm('settings')
  @HttpCode(200)
  restoreQuestion(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.health.restoreQuestion(gym, id);
  }

  @Put('questions-order')
  @GymPerm('settings')
  reorder(@CurrentGym() gym: GymContext, @Body() dto: ReorderDto) {
    return this.health.reorderQuestions(gym, dto.ids);
  }

  @Get('members/:id/answers')
  @GymPerm('measurements')
  answers(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.health.answers(gym, id);
  }

  @Put('members/:id/answers')
  @GymPerm('measurements')
  saveAnswers(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: AnswersDto) {
    return this.health.saveAnswers(gym, id, dto.answers);
  }

  @Get('members/:id/measurements')
  @GymPerm('measurements')
  measurements(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.health.measurements(gym, id);
  }

  @Post('members/:id/measurements')
  @GymPerm('measurements')
  addMeasurement(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: MeasurementDto) {
    return this.health.addMeasurement(gym, id, dto);
  }

  @Delete('measurements/:id')
  @GymPerm('measurements')
  removeMeasurement(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.health.removeMeasurement(gym, id);
  }

  @Post('measurements/:id/restore')
  @GymPerm('measurements')
  @HttpCode(200)
  restoreMeasurement(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.health.restoreMeasurement(gym, id);
  }
}

@Controller('gym')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymSettingsController {
  constructor(private readonly settings: GymSettingsService) {}

  @Get('settings')
  @GymPerm('members:read')
  get(@CurrentGym() gym: GymContext) {
    return this.settings.get(gym);
  }

  @Put('settings')
  @GymPerm('settings')
  update(@CurrentGym() gym: GymContext, @Body() dto: GymInfoDto) {
    return this.settings.update(gym, dto);
  }

  @Post('qr/rotate')
  @GymPerm('settings')
  @HttpCode(200)
  rotateQr(@CurrentGym() gym: GymContext) {
    return this.settings.rotateQr(gym);
  }

  @Get('member-emails')
  @GymPerm('settings')
  emails(@CurrentGym() gym: GymContext) {
    return this.settings.memberEmails(gym);
  }

  @Get('staff')
  @GymPerm('members:read')
  staff(@CurrentGym() gym: GymContext) {
    return this.settings.staff(gym);
  }

  @Post('staff')
  @GymPerm('staff:write')
  addStaff(@CurrentGym() gym: GymContext, @Body() dto: StaffDto) {
    return this.settings.addStaff(gym, dto);
  }

  @Patch('staff/:id')
  @GymPerm('staff:write')
  changeRole(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: StaffRoleDto) {
    return this.settings.changeRole(gym, id, dto.role);
  }

  @Delete('staff/:id')
  @GymPerm('staff:delete')
  removeStaff(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.settings.removeStaff(gym, id);
  }
}

/** Backoffice de Recallyah: alta y supervisión de gyms. */
@Controller('admin/gyms')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminGymsController {
  constructor(private readonly settings: GymSettingsService) {}

  @Get()
  @AdminRoles('admin:read')
  list() {
    return this.settings.listGymsForAdmin((tz) => localNow(tz).day);
  }

  @Post()
  @AdminRoles('admin:billing')
  create(@Body() dto: AdminCreateGymDto) {
    return this.settings.createGym(dto);
  }

  @Post(':id/disable')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  disable(@Param('id') id: string) {
    return this.settings.setGymDisabled(id, true);
  }

  @Post(':id/enable')
  @AdminRoles('admin:billing')
  @HttpCode(200)
  enable(@Param('id') id: string) {
    return this.settings.setGymDisabled(id, false);
  }
}
