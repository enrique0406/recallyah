import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AiQuotaGuard } from './ai-quota.guard';
import { ItemExtractorService } from '../../application/item-extractor.service';
import { ExtractDto } from './dto/extract.dto';

// La IA cuesta tokens de OpenAI. Dos capas:
//   - @Throttle: 20 llamadas / 60s por IP (frena ráfagas).
//   - AiQuotaGuard: cap DIARIO por usuario (frena el goteo caro; AI_DAILY_LIMIT).
// El orden importa: JwtAuthGuard primero (pone req.user), luego el cap por user.
@Throttle({ default: { ttl: 60000, limit: 20 } })
@UseGuards(JwtAuthGuard, AiQuotaGuard)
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
