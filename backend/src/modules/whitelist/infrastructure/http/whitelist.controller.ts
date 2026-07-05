import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TurnstileGuard } from '../../../../shared/security/turnstile.guard';
import { JoinWhitelistDto } from './dto/join-whitelist.dto';
import { JoinWhitelistUseCase } from '../../application/join-whitelist.use-case';
import {
  WHITELIST_REPOSITORY,
  type WhitelistRepository,
} from '../../domain/whitelist.repository.port';
import { Inject } from '@nestjs/common';

// Whitelist de la beta. Endpoints PÚBLICOS (no requieren sesión). Rate limit
// estricto para evitar abuso del alta + envío de correos.
@Throttle({ default: { ttl: 60000, limit: 10 } })
@Controller('whitelist')
export class WhitelistController {
  constructor(
    private readonly joinUC: JoinWhitelistUseCase,
    @Inject(WHITELIST_REPOSITORY) private readonly repo: WhitelistRepository,
  ) {}

  // POST /api/whitelist { email, source? }
  // Turnstile: evita que un bot infle la waitlist y queme correos. Inerte si
  // TURNSTILE_ENABLED != true.
  @UseGuards(TurnstileGuard)
  @Post()
  @HttpCode(201)
  join(@Body() dto: JoinWhitelistDto) {
    return this.joinUC.execute({
      email: dto.email,
      source: dto.source,
      name: dto.name,
      habit: dto.habit,
      usesApp: dto.usesApp,
    });
  }

  // GET /api/whitelist/count → { count } (para mostrar "N anotados" en el landing).
  @Get('count')
  async count(): Promise<{ count: number }> {
    return { count: await this.repo.count() };
  }
}
