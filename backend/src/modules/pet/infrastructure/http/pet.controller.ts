import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { HatchDto } from './dto/hatch.dto';
import {
  GetPetUseCase,
  HatchPetUseCase,
} from '../../application/use-cases/pet.use-cases';

@UseGuards(JwtAuthGuard)
@Controller('pet')
export class PetController {
  constructor(
    private readonly getUC: GetPetUseCase,
    private readonly hatchUC: HatchPetUseCase,
  ) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getUC.execute(user.userId);
  }

  @Post('hatch')
  hatch(@CurrentUser() user: AuthUser, @Body() dto: HatchDto) {
    return this.hatchUC.execute(user.userId, dto.gender);
  }
}
