import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import {
  CreatePrivateLeagueUseCase,
  GetMyLeagueStatusUseCase,
  JoinPrivateLeagueUseCase,
  RemoveMemberFromPrivateLeagueUseCase,
  SyncRecoveredTimeUseCase,
} from '../../application/use-cases/liga.use-cases';
import { CreatePrivateLeagueDto, JoinPrivateLeagueDto, SyncRecoveredTimeDto } from './dto/liga.dto';

@UseGuards(JwtAuthGuard)
@Controller('ligas')
export class LigasController {
  constructor(
    private readonly statusUC: GetMyLeagueStatusUseCase,
    private readonly syncUC: SyncRecoveredTimeUseCase,
    private readonly createPrivateUC: CreatePrivateLeagueUseCase,
    private readonly joinPrivateUC: JoinPrivateLeagueUseCase,
    private readonly removeMemberUC: RemoveMemberFromPrivateLeagueUseCase,
  ) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.statusUC.execute(user.userId);
  }

  @Post('sync')
  sync(@CurrentUser() user: AuthUser, @Body() dto: SyncRecoveredTimeDto) {
    return this.syncUC.execute(user.userId, dto.secondsDelta);
  }

  @Post('privadas')
  createPrivate(@CurrentUser() user: AuthUser, @Body() dto: CreatePrivateLeagueDto) {
    return this.createPrivateUC.execute(user.userId, dto.name);
  }

  @Post('privadas/unirse')
  joinPrivate(@CurrentUser() user: AuthUser, @Body() dto: JoinPrivateLeagueDto) {
    return this.joinPrivateUC.execute(user.userId, dto.inviteCode);
  }

  @Delete('privadas/:leagueGroupId/miembros/:userId')
  removeMember(
    @CurrentUser() user: AuthUser,
    @Param('leagueGroupId') leagueGroupId: string,
    @Param('userId') targetUserId: string,
  ) {
    return this.removeMemberUC.execute(user.userId, leagueGroupId, targetUserId);
  }
}
