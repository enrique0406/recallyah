import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { GetSnapshotUseCase } from '../../application/get-snapshot.use-case';

@UseGuards(JwtAuthGuard)
@Controller('data')
export class DataController {
  constructor(private readonly snapshotUC: GetSnapshotUseCase) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.snapshotUC.execute(user.userId);
  }
}
