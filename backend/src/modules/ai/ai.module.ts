import { Module } from '@nestjs/common';
import { AiController } from './infrastructure/http/ai.controller';
import { AiQuotaGuard } from './infrastructure/http/ai-quota.guard';
import { ItemExtractorService } from './application/item-extractor.service';

@Module({
  controllers: [AiController],
  providers: [ItemExtractorService, AiQuotaGuard],
})
export class AiModule {}
