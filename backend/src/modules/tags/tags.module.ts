import { Module } from '@nestjs/common';
import { TagsController } from './infrastructure/http/tags.controller';
import { PrismaTagRepository } from './infrastructure/persistence/prisma-tag.repository';
import { TAG_REPOSITORY } from './domain/tag.repository.port';
import {
  CreateTagUseCase,
  DeleteTagUseCase,
  ListTagsUseCase,
  UpdateTagColorUseCase,
} from './application/use-cases/tag.use-cases';

const repoProvider = { provide: TAG_REPOSITORY, useClass: PrismaTagRepository };

@Module({
  controllers: [TagsController],
  providers: [
    repoProvider,
    CreateTagUseCase,
    UpdateTagColorUseCase,
    DeleteTagUseCase,
    ListTagsUseCase,
  ],
  // Exporta el puerto y el caso de listar para el snapshot de /data.
  exports: [repoProvider, ListTagsUseCase],
})
export class TagsModule {}
