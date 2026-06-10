import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { CreateTagDto, UpdateTagColorDto } from './dto/tag.dto';
import {
  CreateTagUseCase,
  DeleteTagUseCase,
  ListTagsUseCase,
  UpdateTagColorUseCase,
} from '../../application/use-cases/tag.use-cases';

@UseGuards(JwtAuthGuard)
@Controller('tags')
export class TagsController {
  constructor(
    private readonly listUC: ListTagsUseCase,
    private readonly createUC: CreateTagUseCase,
    private readonly updateColorUC: UpdateTagColorUseCase,
    private readonly deleteUC: DeleteTagUseCase,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.listUC.execute(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTagDto) {
    return this.createUC.execute(user.userId, dto);
  }

  @Patch(':id')
  updateColor(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateTagColorDto,
  ) {
    return this.updateColorUC.execute(user.userId, id, dto.color);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.deleteUC.execute(user.userId, id);
    return { ok: true };
  }
}
