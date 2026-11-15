import { Throttle } from '@nestjs/throttler';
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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentAdminRegion } from '../../../../shared/auth/admin-region.decorator';
import type { AdminRegion } from '../../../../shared/auth/admin-roles.decorator';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import { localNow } from '../../../../core/domain/tz';
import { GymMembersService } from '../../application/gym-members.service';
import { GymRoutinesService } from '../../application/gym-routines.service';
import { GymHealthService } from '../../application/gym-health.service';
import { GymSettingsService } from '../../application/gym-settings.service';
import { GymAuditService } from '../../application/gym-audit.service';
import { CurrentGym, GymGuard, GymPerm, type GymContext } from './gym.guard';
import {
  AdminCreateGymDto,
  CreateOwnGymDto,
  GymBillingDto,
  AnswersDto,
  AssignDto,
  ExerciseDto,
  FounderDto,
  ImportExercisesDto,
  GymInfoDto,
  MeasurementDto,
  MemberDto,
  MemberListQueryDto,
  BranchDto,
  GymConfigDto,
  GroupMemberDto,
  ImprovementDto,
  ImprovementStatusDto,
  ImportMembersDto,
  MarkQrPrintedDto,
  PayDto,
  PlanDto,
  QuestionDto,
  ReorderDto,
  RoutineDto,
  StaffDto,
  StaffPermissionsDto,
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

  /** Primer gimnasio de quien se registra: queda como dueño. */
  @Post('gyms')
  createFirst(@CurrentUser() user: AuthUser, @Body() dto: CreateOwnGymDto) {
    return this.settings.createOwnGym(user.email, dto);
  }
}

@Controller('gym')
@UseGuards(JwtAuthGuard, GymGuard)
export class GymMembersController {
  constructor(private readonly members: GymMembersService) {}

  @Get('home')
  @GymPerm('members:read')
  async home(@CurrentGym() gym: GymContext, @Query('branchId') branchId?: string) {
    const h = await this.members.home(gym, branchId || undefined);
    // El entrenador no maneja plata: ni cobros ni ingresos.
    return gym.permissions.includes('payments') ? h : { ...h, toCollect: 0, expectedIncome: 0, avgIncome: 0, paidThisMonth: 0 };
  }

  @Get('members')
  @GymPerm('members:read')
  list(@CurrentGym() gym: GymContext, @Query() q: MemberListQueryDto) {
    return this.members.list(gym, q.filter, q.q, q.branchId || undefined);
  }

  @Get('members/collections')
  @GymPerm('payments')
  collections(@CurrentGym() gym: GymContext, @Query('branchId') branchId?: string) {
    return this.members.collections(gym, branchId || undefined);
  }

  @Post('members/import')
  @GymPerm('members:write')
  @HttpCode(200)
  importMembers(@CurrentGym() gym: GymContext, @Body() dto: ImportMembersDto) {
    return this.members.importMembers(gym, dto.rows as never, dto.dryRun === true, dto.branchId || undefined);
  }

  @Get('inbody')
  @GymPerm('measurements')
  inbody(@CurrentGym() gym: GymContext, @Query('branchId') branchId?: string) {
    return this.members.inbodyOverview(gym, branchId || undefined);
  }

  @Get('members/:id')
  @GymPerm('members:read')
  async detail(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    const d = await this.members.detail(gym, id);
    // El entrenador no maneja pagos: no ve el historial.
    return gym.permissions.includes('payments') ? d : { ...d, payments: [] };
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
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(200)
  pay(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: PayDto) {
    return this.members.markPaid(gym, id, { amount: dto?.amount, method: dto?.method, password: dto?.password });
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

  @Post('members/:id/confirm')
  @GymPerm('members:write')
  @HttpCode(200)
  confirm(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.members.confirm(gym, id);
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

  /** Agrega a otro cliente como integrante del plan en pareja / familiar de este. */
  @Post('members/:id/group')
  @GymPerm('members:write')
  @HttpCode(200)
  linkGroup(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: GroupMemberDto) {
    return this.members.linkGroupMember(gym, id, dto.memberId);
  }

  @Delete('members/:id/group/:memberId')
  @GymPerm('members:write')
  unlinkGroup(@CurrentGym() gym: GymContext, @Param('id') id: string, @Param('memberId') memberId: string) {
    return this.members.unlinkGroupMember(gym, id, memberId);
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

  @Post('exercises/import')
  @HttpCode(200)
  importExercises(@CurrentGym() gym: GymContext, @Body() dto: ImportExercisesDto) {
    return this.routines.importExercises(gym, dto.rows);
  }

  @Post('exercises/upload')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 3 * 1024 * 1024, files: 1 } }))
  uploadExerciseImage(@CurrentGym() gym: GymContext, @UploadedFile() file?: { buffer: Buffer }) {
    return this.routines.saveExerciseImage(gym, file);
  }

  @Post('exercises/seed-base')
  @HttpCode(200)
  seedBaseLibrary(@CurrentGym() gym: GymContext) {
    return this.routines.seedBaseLibrary(gym);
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
  templates(@CurrentGym() gym: GymContext, @Query('branchId') branchId?: string) {
    return this.routines.listTemplates(gym, branchId || undefined);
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
    return this.routines.assign(gym, id, dto.memberIds, { startDate: dto.startDate, confirmDuplicates: dto.confirmDuplicates === true });
  }

  @Get('members/:id/routine')
  memberRoutines(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.routines.memberRoutines(gym, id);
  }

  @Delete('members/:id/routine')
  unassign(@CurrentGym() gym: GymContext, @Param('id') id: string, @Query('assignmentId') assignmentId?: string) {
    return this.routines.unassign(gym, id, assignmentId || undefined);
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
  constructor(
    private readonly settings: GymSettingsService,
    private readonly audit: GymAuditService,
  ) {}

  @Get('settings')
  @GymPerm('members:read')
  get(@CurrentGym() gym: GymContext) {
    return this.settings.get(gym);
  }

  /** Lo que Recallyah le cobra al mes: plan de cada sede + personal que pasa el cupo. */
  @Get('billing')
  @GymPerm('settings')
  billing(@CurrentGym() gym: GymContext) {
    return this.settings.billing(gym);
  }

  /** Historial de hechos del gimnasio: personal, QR, cobros, lo que hizo Recallyah. */
  @Get('audit')
  @GymPerm('settings')
  audit_(@CurrentGym() gym: GymContext) {
    return this.audit.history(gym.gymId);
  }

  @Put('settings')
  @GymPerm('gym:edit')
  update(@CurrentGym() gym: GymContext, @Body() dto: GymInfoDto) {
    return this.settings.update(gym, dto);
  }

  @Put('settings/config')
  @GymPerm('settings')
  config(@CurrentGym() gym: GymContext, @Body() dto: GymConfigDto) {
    return this.settings.setReminderDays(gym, dto.reminderDays);
  }

  @Get('onboarding')
  @GymPerm('plans:write')
  onboarding(@CurrentGym() gym: GymContext, @Query('branchId') branchId?: string) {
    return this.settings.onboarding(gym, branchId || undefined);
  }

  /** Solicitudes de mejora que este gimnasio ya mandó (su historial). */
  @Get('improvements')
  @GymPerm('settings')
  improvements(@CurrentGym() gym: GymContext) {
    return this.settings.listImprovements(gym);
  }

  /** El gimnasio manda una carta pidiendo una mejora; llega al backoffice. */
  @Post('improvements')
  @GymPerm('settings')
  @HttpCode(200)
  sendImprovement(@CurrentGym() gym: GymContext, @Body() dto: ImprovementDto) {
    return this.settings.submitImprovement(gym, dto);
  }

  @Post('qr/printed')
  @GymPerm('settings')
  @HttpCode(200)
  qrPrinted(@CurrentGym() gym: GymContext, @Body() dto: MarkQrPrintedDto) {
    return this.settings.markQrPrinted(gym, dto.branchId);
  }

  @Get('member-emails')
  @GymPerm('settings')
  emails(@CurrentGym() gym: GymContext) {
    return this.settings.memberEmails(gym);
  }

  @Get('staff')
  @GymPerm('staff:write')
  staff(@CurrentGym() gym: GymContext) {
    return this.settings.staff(gym);
  }

  @Post('staff')
  @GymPerm('staff:write')
  addStaff(@CurrentGym() gym: GymContext, @Body() dto: StaffDto) {
    return this.settings.addStaff(gym, dto);
  }

  @Put('staff/:id/permissions')
  @GymPerm('staff:write')
  setPermissions(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: StaffPermissionsDto) {
    return this.settings.setStaffPermissions(gym, id, dto.permissions);
  }

  @Patch('staff/:id')
  @GymPerm('staff:write')
  changeRole(@CurrentGym() gym: GymContext, @Param('id') id: string, @Body() dto: StaffRoleDto) {
    return this.settings.changeRole(gym, id, dto.role);
  }

  @Delete('staff/:id')
  @GymPerm('staff:write')
  removeStaff(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.settings.removeStaff(gym, id);
  }

  @Post('staff/:id/reactivate')
  @GymPerm('staff:write')
  @HttpCode(200)
  reactivate(@CurrentGym() gym: GymContext, @Param('id') id: string) {
    return this.settings.reactivateStaff(gym, id);
  }
}

/** Backoffice de Recallyah: alta y supervisión de gyms. Los encargados regionales (CR / MX) solo ven y tocan los de su país. */
@Controller('admin/gyms')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminGymsController {
  constructor(
    private readonly settings: GymSettingsService,
    private readonly audit: GymAuditService,
  ) {}

  @Get()
  @AdminRoles('admin:gyms')
  async list(@CurrentAdminRegion() region: AdminRegion | null) {
    const all = await this.settings.listGymsForAdmin((tz) => localNow(tz).day);
    return region ? all.filter((g) => g.country === region) : all;
  }

  /** Sedes (sub-gimnasios) de un gym, con socios activos por sede. */
  @Get(':id/branches')
  @AdminRoles('admin:gyms')
  async branches(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.branchesForAdmin(id, (tz) => localNow(tz).day);
  }

  /** Sesiones del Board de este gym: quién entró, cuándo y desde dónde (máxima seguridad). */
  @Get(':id/sessions')
  @AdminRoles('admin:gyms')
  async sessions(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.sessionsForAdmin(id);
  }

  /** Historial de hechos de este gym: personal, QR, cobros, lo que hizo Recallyah. */
  @Get(':id/audit')
  @AdminRoles('admin:gyms')
  async audit_(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null) {
    await this.settings.assertGymInRegion(id, region);
    return this.audit.history(id);
  }

  @Post()
  @AdminRoles('admin:gyms')
  create(@Body() dto: AdminCreateGymDto, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    return this.settings.createGym(region ? { ...dto, country: region } : dto, user.email);
  }

  @Post(':id/billing')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async billing(@Param('id') id: string, @Body() dto: GymBillingDto, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.setBilling(id, dto, user.email);
  }

  /** Contraseña temporal nueva para el dueño que aún no entró (se muestra una vez). */
  @Post(':id/reset-owner-password')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async resetOwnerPassword(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.resetOwnerPassword(id, user.email);
  }

  @Post(':id/rotate-qr')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async rotateQr(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.rotateQrFor(id, user.email);
  }

  /** Recallyah imprime el QR por el gimnasio: marca el paso de la guía de inicio como hecho. */
  @Post(':id/qr-printed')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async qrPrinted(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.markQrPrintedAdmin(id, user.email);
  }

  @Post(':id/disable')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async disable(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.setGymDisabled(id, true, user.email);
  }

  @Post(':id/enable')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async enable(@Param('id') id: string, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.setGymDisabled(id, false, user.email);
  }

  @Post(':id/founder')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  async founder(@Param('id') id: string, @Body() dto: FounderDto, @CurrentAdminRegion() region: AdminRegion | null, @CurrentUser() user: AuthUser) {
    await this.settings.assertGymInRegion(id, region);
    return this.settings.setFounder(id, dto.founder, user.email);
  }

  /** Cartas de mejora que mandaron los gimnasios (Board → Perfil → Solicitudes). */
  @Get('improvements')
  @AdminRoles('admin:gyms')
  improvements(@CurrentAdminRegion() region: AdminRegion | null) {
    return this.settings.listImprovementsForAdmin(region);
  }

  /** Marca una carta como leída o atendida. */
  @Post('improvements/:id/status')
  @AdminRoles('admin:gyms')
  @HttpCode(200)
  improvementStatus(@Param('id') id: string, @Body() dto: ImprovementStatusDto, @CurrentAdminRegion() region: AdminRegion | null) {
    return this.settings.setImprovementStatus(id, dto.status, region);
  }
}
