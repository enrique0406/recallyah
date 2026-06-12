import { Module } from '@nestjs/common';
import { CompletionsController } from './infrastructure/http/completions.controller';
import { PrismaCompletionRepository } from './infrastructure/persistence/prisma-completion.repository';
import { COMPLETION_REPOSITORY } from './domain/completion.repository.port';
import {
  ListCompletionsUseCase,
  SetCompletionCountUseCase,
  ToggleCompletionUseCase,
} from './application/use-cases/completion.use-cases';

const repoProvider = {
  provide: COMPLETION_REPOSITORY,
  useClass: PrismaCompletionRepository,
};

@Module({
  controllers: [CompletionsController],
  providers: [
    repoProvider,
    ToggleCompletionUseCase,
    SetCompletionCountUseCase,
    ListCompletionsUseCase,
  ],
  exports: [repoProvider, ListCompletionsUseCase],
})
export class CompletionsModule {}
