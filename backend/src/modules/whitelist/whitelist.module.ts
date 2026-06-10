import { Module } from '@nestjs/common';
import { WhitelistController } from './infrastructure/http/whitelist.controller';
import { PrismaWhitelistRepository } from './infrastructure/persistence/prisma-whitelist.repository';
import { WHITELIST_REPOSITORY } from './domain/whitelist.repository.port';
import { JoinWhitelistUseCase } from './application/join-whitelist.use-case';
import { BrevoEmailService } from './infrastructure/email/brevo-email.service';

const repoProvider = { provide: WHITELIST_REPOSITORY, useClass: PrismaWhitelistRepository };

@Module({
  controllers: [WhitelistController],
  providers: [repoProvider, JoinWhitelistUseCase, BrevoEmailService],
  // Exporta el servicio de email para reutilizarlo en futuras invitaciones.
  exports: [BrevoEmailService, repoProvider],
})
export class WhitelistModule {}
