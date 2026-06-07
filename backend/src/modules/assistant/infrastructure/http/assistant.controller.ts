import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { ChatService } from '../../application/chat.service';
import { ChatDto } from './dto/chat.dto';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly chat: ChatService) {}

  @Get('health')
  health() {
    return { ok: true, model: this.chat.model, keyLoaded: this.chat.keyLoaded };
  }

  @UseGuards(JwtAuthGuard)
  @Post('chat')
  send(@Body() dto: ChatDto) {
    return this.chat.chat(dto);
  }
}
