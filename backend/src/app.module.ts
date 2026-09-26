import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './shared/prisma/prisma.module';
import { SharedAuthModule } from './shared/auth/shared-auth.module';
import { AuthModule } from './modules/auth/auth.module';
import { ItemsModule } from './modules/items/items.module';
import { CompletionsModule } from './modules/completions/completions.module';
import { NotesModule } from './modules/notes/notes.module';
import { PetModule } from './modules/pet/pet.module';
import { AppDaysModule } from './modules/app-days/app-days.module';
import { DataModule } from './modules/data/data.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { StoryModule } from './modules/story/story.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    SharedAuthModule,
    AuthModule,
    ItemsModule,
    CompletionsModule,
    NotesModule,
    PetModule,
    AppDaysModule,
    DataModule,
    MetricsModule,
    AssistantModule,
    StoryModule,
  ],
})
export class AppModule {}
