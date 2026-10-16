import { Module } from '@nestjs/common';
import { ChestsModule } from '../chests/chests.module';
import { LigasModule } from '../ligas/ligas.module';
import { DesafiosController } from './desafios.controller';
import { DesafiosService } from './desafios.service';
import { DuoService } from './duo.service';

// Desafíos de Hábitos (spec 3.3): dan cofres. LigasModule aporta el XP del período.
@Module({
  imports: [ChestsModule, LigasModule],
  controllers: [DesafiosController],
  providers: [DesafiosService, DuoService],
})
export class DesafiosModule {}
