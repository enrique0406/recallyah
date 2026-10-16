import { Module } from '@nestjs/common';
import { LigasModule } from '../ligas/ligas.module';
import { RetosController } from './retos.controller';
import { RetosScheduler } from './retos.scheduler';
import { RetosService } from './retos.service';

// Retos entre amigos con apuesta (spec 5.3). LigasModule: el XP del periodo.
@Module({
  imports: [LigasModule],
  controllers: [RetosController],
  providers: [RetosService, RetosScheduler],
})
export class RetosModule {}
