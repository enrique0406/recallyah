import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import {
  CreateItemDto,
  ReorderDto,
  SetItemTagsDto,
  UpdateItemDto,
} from './dto/item.dto';
import {
  ArchiveItemUseCase,
  CreateItemUseCase,
  DeleteItemUseCase,
  ReorderItemsUseCase,
  RestoreItemUseCase,
  SetItemTagsUseCase,
  UpdateItemUseCase,
} from '../../application/use-cases/item.use-cases';
import type { ItemData } from '../../domain/item.entity';
import type { Weekday } from '../../../../core/domain/types';

// DTO HTTP -> datos de dominio (estrecha number[] a Weekday[]).
// Exportada para poder testear el mapeo campo a campo (ver items.controller.spec).
export function toItemData(dto: CreateItemDto | UpdateItemDto): ItemData {
  return {
    id: (dto as CreateItemDto).id,
    createdAt: (dto as CreateItemDto).createdAt,
    text: dto.text as string,
    startTime: dto.startTime,
    endTime: dto.endTime,
    reminderTime: dto.reminderTime,
    // Evento de fecha fija: sin esto el `date` del DTO se perdía y el evento se
    // guardaba como rutina (date=NULL). El mapper de persistencia ya lo soporta.
    date: dto.date,
    days: dto.days as Weekday[] | undefined,
    tag: dto.tag,
    isHabit: dto.isHabit,
    order: dto.order,
    archived: dto.archived,
    target: dto.target
      ? { type: dto.target.type, count: dto.target.count, days: dto.target.days as Weekday[] | undefined }
      : dto.target, // null o undefined pasan tal cual
    repDurationMin: dto.repDurationMin,
  };
}

@UseGuards(JwtAuthGuard)
@Controller('items')
export class ItemsController {
  constructor(
    private readonly createUC: CreateItemUseCase,
    private readonly updateUC: UpdateItemUseCase,
    private readonly archiveUC: ArchiveItemUseCase,
    private readonly restoreUC: RestoreItemUseCase,
    private readonly deleteUC: DeleteItemUseCase,
    private readonly reorderUC: ReorderItemsUseCase,
    private readonly setTagsUC: SetItemTagsUseCase,
  ) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateItemDto) {
    return this.createUC.execute(user.userId, toItemData(dto));
  }

  @Patch('reorder')
  async reorder(@CurrentUser() user: AuthUser, @Body() dto: ReorderDto) {
    await this.reorderUC.execute(user.userId, dto.orderedIds);
    return { ok: true };
  }

  @Patch(':id/archive')
  archive(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.archiveUC.execute(user.userId, id);
  }

  // Desarchivar: vuelve a contar para el cupo del plan (403 si no hay lugar).
  @Patch(':id/restore')
  restore(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.restoreUC.execute(user.userId, id);
  }

  // Borrado DEFINITIVO (se lleva completions e item_tags). Archivar es lo blando.
  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.deleteUC.execute(user.userId, id);
    return { ok: true };
  }

  // Reemplaza el set de tags del item (item_tags). Idempotente.
  @Put(':id/tags')
  async setTags(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: SetItemTagsDto,
  ) {
    await this.setTagsUC.execute(user.userId, id, dto.tagIds);
    return { ok: true };
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateItemDto,
  ) {
    return this.updateUC.execute(user.userId, id, toItemData(dto));
  }
}
