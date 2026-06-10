import { Module } from '@nestjs/common';
import { AiController } from './infrastructure/http/ai.controller';
import { ItemExtractorService } from './application/item-extractor.service';

@Module({
  controllers: [AiController],
  providers: [ItemExtractorService],
})
export class AiModule {}
