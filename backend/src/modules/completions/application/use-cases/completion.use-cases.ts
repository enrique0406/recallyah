import { Inject, Injectable } from '@nestjs/common';
import {
  COMPLETION_REPOSITORY,
  type CompletionRepository,
} from '../../domain/completion.repository.port';
import type {
  CompletionEntity,
  SetCompletionInput,
  ToggleResult,
} from '../../domain/completion.entity';

@Injectable()
export class ToggleCompletionUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
  ) {}
  execute(userId: string, itemId: string, day: string): Promise<ToggleResult> {
    return this.repo.toggle(userId, itemId, day);
  }
}

@Injectable()
export class SetCompletionUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
  ) {}
  execute(userId: string, input: SetCompletionInput): Promise<CompletionEntity | null> {
    return this.repo.set(userId, input);
  }
}

@Injectable()
export class ListCompletionsUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
  ) {}
  execute(userId: string): Promise<CompletionEntity[]> {
    return this.repo.findAllByUser(userId);
  }
}
