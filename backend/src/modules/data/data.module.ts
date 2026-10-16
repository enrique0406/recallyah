import { Module } from '@nestjs/common';
import { DataController } from './infrastructure/http/data.controller';
import { GetSnapshotUseCase } from './application/get-snapshot.use-case';
import { ItemsModule } from '../items/items.module';
import { CompletionsModule } from '../completions/completions.module';
import { NotesModule } from '../notes/notes.module';
import { PetModule } from '../pet/pet.module';
import { AppDaysModule } from '../app-days/app-days.module';
import { TagsModule } from '../tags/tags.module';
import { StepsModule } from '../steps/steps.module';
import { StreakModule } from '../streak/streak.module';

// Agrega los casos de listar de cada feature en un único snapshot.
@Module({
  imports: [ItemsModule, CompletionsModule, NotesModule, PetModule, AppDaysModule, TagsModule, StepsModule, StreakModule],
  controllers: [DataController],
  providers: [GetSnapshotUseCase],
})
export class DataModule {}
