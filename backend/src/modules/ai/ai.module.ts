import { Module } from '@nestjs/common';
import { AiController } from './infrastructure/http/ai.controller';
import { AiQuotaGuard } from './infrastructure/http/ai-quota.guard';
import { AiConsentGuard } from './infrastructure/http/ai-consent.guard';
import { ItemExtractorService } from './application/item-extractor.service';
import { AiReportService } from './application/ai-report.service';

@Module({
  controllers: [AiController],
  providers: [ItemExtractorService, AiReportService, AiQuotaGuard, AiConsentGuard],
})
export class AiModule {}
