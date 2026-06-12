import { Module } from '@nestjs/common';
import { WhitelistController } from './infrastructure/http/whitelist.controller';
import { PrismaWhitelistRepository } from './infrastructure/persistence/prisma-whitelist.repository';
import { WHITELIST_REPOSITORY } from './domain/whitelist.repository.port';
import { JoinWhitelistUseCase } from './application/join-whitelist.use-case';

const repoProvider = { provide: WHITELIST_REPOSITORY, useClass: PrismaWhitelistRepository };

// El envío de correos lo provee EmailModule (global), así que acá no se declara
// nada de email: el use-case inyecta EmailService directamente.
@Module({
  controllers: [WhitelistController],
  providers: [repoProvider, JoinWhitelistUseCase],
  exports: [repoProvider],
})
export class WhitelistModule {}
