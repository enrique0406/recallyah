import { Module } from '@nestjs/common';
import { ItemsController } from './infrastructure/http/items.controller';
import { PrismaItemRepository } from './infrastructure/persistence/prisma-item.repository';
import { ITEM_REPOSITORY } from './domain/item.repository.port';
import {
  ArchiveItemUseCase,
  CreateItemUseCase,
  CreateItemsUseCase,
  ListItemsUseCase,
  ReorderItemsUseCase,
  SetItemTagsUseCase,
  UpdateItemUseCase,
} from './application/use-cases/item.use-cases';

const repoProvider = { provide: ITEM_REPOSITORY, useClass: PrismaItemRepository };

@Module({
  controllers: [ItemsController],
  providers: [
    repoProvider,
    CreateItemUseCase,
    CreateItemsUseCase,
    UpdateItemUseCase,
    ArchiveItemUseCase,
    ReorderItemsUseCase,
    SetItemTagsUseCase,
    ListItemsUseCase,
  ],
  // Exporta el puerto y el caso de listar para los módulos data/metrics.
  exports: [repoProvider, ListItemsUseCase],
})
export class ItemsModule {}
