import { Module } from '@nestjs/common';
import { ItemsModule } from '../items/items.module';
import { PetModule } from '../pet/pet.module';
import { StoreModule } from '../store/store.module';
import { TagsController } from './infrastructure/http/tags.controller';
import { PrismaTagRepository } from './infrastructure/persistence/prisma-tag.repository';
import { TAG_REPOSITORY } from './domain/tag.repository.port';
import {
  CreateTagUseCase,
  DeleteTagUseCase,
  ListTagsUseCase,
  UpdateTagColorUseCase,
  UpdateTagSkinUseCase,
} from './application/use-cases/tag.use-cases';

const repoProvider = { provide: TAG_REPOSITORY, useClass: PrismaTagRepository };

@Module({
  // ItemsModule exporta ITEM_REPOSITORY: borrar un tag "con sus eventos" necesita
  // el repo de items (buscar los ids del tag y borrarlos).
  //
  // StoreModule exporta STORE_REPOSITORY: crear o recolorear una etiqueta tiene
  // que verificar que ese color sea del usuario, porque el color lo manda el
  // cliente y si no cualquiera se queda uno de paquete gratis.
  //
  // PetModule aporta RecalcPetPointsUseCase: borrar un tag con withItems=true
  // borra items (ver DeleteTagUseCase), y eso también recalcula puntos por las
  // mismas razones que DeleteItemUseCase.
  imports: [ItemsModule, PetModule, StoreModule],
  controllers: [TagsController],
  providers: [
    repoProvider,
    CreateTagUseCase,
    UpdateTagColorUseCase,
    UpdateTagSkinUseCase,
    DeleteTagUseCase,
    ListTagsUseCase,
  ],
  // Exporta el puerto y el caso de listar para el snapshot de /data.
  exports: [repoProvider, ListTagsUseCase],
})
export class TagsModule {}
