import { Module } from '@nestjs/common';
import { AssistantController } from './infrastructure/http/assistant.controller';
import { ChatService } from './application/chat.service';

@Module({
  controllers: [AssistantController],
  providers: [ChatService],
})
export class AssistantModule {}
