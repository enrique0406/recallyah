import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { PetModule } from '../pet/pet.module';
import { ItemsController } from './infrastructure/http/items.controller';
import { PrismaItemRepository } from './infrastructure/persistence/prisma-item.repository';
import { ITEM_REPOSITORY } from './domain/item.repository.port';
import {
  ArchiveItemUseCase,
  CreateItemUseCase,
  DeleteItemUseCase,
  ListItemsUseCase,
  ReorderItemsUseCase,
  RestoreItemUseCase,
  SetItemTagsUseCase,
  UpdateItemUseCase,
} from './application/use-cases/item.use-cases';

const repoProvider = { provide: ITEM_REPOSITORY, useClass: PrismaItemRepository };

@Module({
  // BillingModule aporta PlanService: un item congelado no se edita ni se desarchiva.
  // PetModule aporta RecalcPetPointsUseCase: borrar un item se lleva sus completions.
  imports: [BillingModule, PetModule],
  controllers: [ItemsController],
  providers: [
    repoProvider,
    CreateItemUseCase,
    UpdateItemUseCase,
    ArchiveItemUseCase,
    RestoreItemUseCase,
    DeleteItemUseCase,
    ReorderItemsUseCase,
    SetItemTagsUseCase,
    ListItemsUseCase,
  ],
  // Exporta el puerto y el caso de listar para los módulos data/metrics.
  exports: [repoProvider, ListItemsUseCase],
})
export class ItemsModule {}
