import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { CreateNoteDto, UpdateNoteDto } from './dto/note.dto';
import {
  CreateNoteUseCase,
  DeleteNoteUseCase,
  TogglePinUseCase,
  UpdateNoteUseCase,
} from '../../application/use-cases/note.use-cases';

@UseGuards(JwtAuthGuard)
@Controller('notes')
export class NotesController {
  constructor(
    private readonly createUC: CreateNoteUseCase,
    private readonly updateUC: UpdateNoteUseCase,
    private readonly deleteUC: DeleteNoteUseCase,
    private readonly togglePinUC: TogglePinUseCase,
  ) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateNoteDto) {
    return this.createUC.execute(user.userId, dto);
  }

  @Patch(':id/pin')
  pin(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.togglePinUC.execute(user.userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateNoteDto,
  ) {
    return this.updateUC.execute(user.userId, id, dto);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.deleteUC.execute(user.userId, id);
    return { ok: true };
  }
}
