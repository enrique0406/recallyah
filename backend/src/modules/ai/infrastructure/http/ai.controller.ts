import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { ItemExtractorService } from '../../application/item-extractor.service';
import { ExtractDto } from './dto/extract.dto';

// La IA cuesta tokens de OpenAI: tope 20 llamadas / 60s por IP.
@Throttle({ default: { ttl: 60000, limit: 20 } })
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly extractor: ItemExtractorService) {}

  // POST /api/ai/extract { text, existingTags? }
  //   → { ok:true, items:[...] } | { ok:false, message }
  // La IA SOLO extrae hábitos/rutinas a crear; no conversa ni edita.
  @Post('extract')
  @HttpCode(200)
  extract(@Body() dto: ExtractDto) {
    return this.extractor.extract(dto.text, dto.existingTags ?? []);
  }
}
