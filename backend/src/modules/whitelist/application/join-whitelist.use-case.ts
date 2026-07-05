import { ConflictException, Injectable, Logger } from '@nestjs/common';
import {
  WHITELIST_REPOSITORY,
  type WhitelistRepository,
} from '../domain/whitelist.repository.port';
import type { JoinWhitelistData } from '../domain/whitelist.entity';
import { Inject } from '@nestjs/common';
import { EmailService } from '../../../email/email.service';

export interface JoinWhitelistResult {
  ok: true;
  message: string;
}

@Injectable()
export class JoinWhitelistUseCase {
  private readonly logger = new Logger('Whitelist');

  constructor(
    @Inject(WHITELIST_REPOSITORY) private readonly repo: WhitelistRepository,
    private readonly email: EmailService,
  ) {}

  async execute(data: JoinWhitelistData): Promise<JoinWhitelistResult> {
    const email = data.email.trim().toLowerCase();

    // Sin duplicados: si ya está, lo informamos con claridad (409).
    const existing = await this.repo.findByEmail(email);
    if (existing) {
      throw new ConflictException('Este correo ya está en la whitelist.');
    }

    const name = data.name?.trim() || null;
    const entry = await this.repo.create({
      email,
      source: data.source ?? 'landing',
      name,
      habit: data.habit?.trim() || null,
      usesApp: data.usesApp?.trim() || null,
    });

    // Confirmación best-effort: si el correo falla, el alta NO se revierte (el
    // usuario queda en la lista; confirmationSent=false para reintentar luego).
    // Saludo personalizado con el nombre si lo dieron; si no, la plantilla cae
    // a "¡Hola!" (ver limpieza de placeholders en EmailService).
    const sent = await this.email.sendTemplate('waitlist-welcome', email, { NOMBRE: name ?? '' });
    if (sent.ok) {
      await this.repo.markConfirmationSent(entry.id).catch(() => undefined);
    } else {
      this.logger.warn(`Alta OK pero no se envió la confirmación a ${email}: ${sent.error}`);
    }

    return { ok: true, message: '¡Listo! Estás en la whitelist. Te enviamos un correo de confirmación.' };
  }
}
