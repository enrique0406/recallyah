import { ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import {
  WHITELIST_REPOSITORY,
  type WhitelistRepository,
} from '../domain/whitelist.repository.port';
import type { JoinWhitelistData } from '../domain/whitelist.entity';
import { BrevoEmailService } from '../infrastructure/email/brevo-email.service';
import { whitelistConfirmationEmail } from '../infrastructure/email/templates/whitelist-confirmation.template';

export interface JoinWhitelistResult {
  ok: true;
  message: string;
}

@Injectable()
export class JoinWhitelistUseCase {
  private readonly logger = new Logger('Whitelist');

  constructor(
    @Inject(WHITELIST_REPOSITORY) private readonly repo: WhitelistRepository,
    private readonly email: BrevoEmailService,
  ) {}

  async execute(data: JoinWhitelistData): Promise<JoinWhitelistResult> {
    const email = data.email.trim().toLowerCase();

    // Sin duplicados: si ya está, lo informamos con claridad (409).
    const existing = await this.repo.findByEmail(email);
    if (existing) {
      throw new ConflictException('Este correo ya está en la whitelist.');
    }

    const entry = await this.repo.create({ email, source: data.source ?? 'landing' });

    // Confirmación best-effort: si el correo falla, el alta NO se revierte (el
    // usuario queda en la lista; confirmationSent=false para reintentar luego).
    const tmpl = whitelistConfirmationEmail({ email });
    const sent = await this.email.send({
      to: email,
      subject: tmpl.subject,
      html: tmpl.html,
      text: tmpl.text,
    });
    if (sent.ok) {
      await this.repo.markConfirmationSent(entry.id).catch(() => undefined);
    } else {
      this.logger.warn(`Alta OK pero no se envió la confirmación a ${email}: ${sent.error}`);
    }

    return { ok: true, message: '¡Listo! Estás en la whitelist. Te enviamos un correo de confirmación.' };
  }
}
