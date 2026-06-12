import { Inject, Injectable } from '@nestjs/common';
import {
  COMPLETION_REPOSITORY,
  type CompletionRepository,
} from '../../domain/completion.repository.port';
import type { CompletionEntity, ToggleResult } from '../../domain/completion.entity';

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
export class SetCompletionCountUseCase {
  constructor(
    @Inject(COMPLETION_REPOSITORY) private readonly repo: CompletionRepository,
  ) {}
  execute(userId: string, itemId: string, day: string, count: number): Promise<ToggleResult> {
    return this.repo.setCount(userId, itemId, day, count);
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
