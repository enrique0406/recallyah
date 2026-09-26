import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { EnterStoryDto, StoryEventDto } from './dto/story.dto';
import { StoryAdminGuard } from './story-admin.guard';
import { StoryService } from './story.service';

@Controller('story')
export class StoryController {
  constructor(private readonly story: StoryService) {}

  @Post('enter')
  enter(@Body() body: EnterStoryDto) {
    return this.story.enter(body.email, body.acceptTerms);
  }

  @Post('events')
  event(@Body() body: StoryEventDto) {
    return this.story.track(body.email, body.type, body.payload);
  }

  @UseGuards(StoryAdminGuard)
  @Get('admin/summary')
  summary() {
    return this.story.summary();
  }

  @UseGuards(StoryAdminGuard)
  @Get('admin/readers')
  readers() {
    return this.story.readers();
  }
}
