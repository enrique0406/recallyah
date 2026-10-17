import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { AiQuotaGuard } from './ai-quota.guard';
import { AiConsentGuard } from './ai-consent.guard';
import { ItemExtractorService } from '../../application/item-extractor.service';
import { AiReportService } from '../../application/ai-report.service';
import { ExtractDto } from './dto/extract.dto';
import { ReportAiDto } from './dto/report.dto';

// La IA cuesta tokens de OpenAI. Dos capas:
//   - @Throttle: 20 llamadas / 60s por IP (frena ráfagas).
//   - AiQuotaGuard: cap por usuario (gratis: mensual · Pro: diario) (frena el goteo caro; AI_DAILY_LIMIT).
// El orden importa: JwtAuthGuard primero (pone req.user), luego el cap por user.
@Throttle({ default: { ttl: 60000, limit: 20 } })
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(
    private readonly extractor: ItemExtractorService,
    private readonly reports: AiReportService,
  ) {}

  // POST /api/ai/extract { text, existingTags? }
  //   → { ok:true, items:[...] } | { ok:false, message }
  // La IA SOLO extrae hábitos/rutinas a crear; no conversa ni edita.
  // AiConsentGuard va ANTES del de cuota: sin consentimiento no se gasta cupo.
  @Post('extract')
  @UseGuards(AiConsentGuard, AiQuotaGuard)
  @HttpCode(200)
  extract(@Body() dto: ExtractDto) {
    return this.extractor.extract(dto.text, dto.existingTags ?? [], dto.language, dto.today);
  }

  // POST /api/ai/report { inputText, output?, reason? } → { ok:true }
  // Reportar un resultado de la IA (contenido ofensivo o mal extraído).
  // A propósito NO pasa por AiConsentGuard: alguien que acaba de revocar el
  // consentimiento por un resultado feo tiene que poder reportarlo igual.
  @Post('report')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @HttpCode(200)
  report(@CurrentUser() user: AuthUser, @Body() dto: ReportAiDto) {
    return this.reports.report(user.userId, dto);
  }
}
