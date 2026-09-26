import { Module } from '@nestjs/common';
import { StoryController } from './story.controller';
import { StoryService } from './story.service';
import { StoryAdminGuard } from './story-admin.guard';

@Module({
  controllers: [StoryController],
  providers: [StoryService, StoryAdminGuard],
})
export class StoryModule {}
