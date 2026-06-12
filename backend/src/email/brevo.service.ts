import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  error?: string;
}

// Transporte de bajo nivel: envío transaccional vía la API HTTP de Brevo (NO
// SMTP, NO plantillas de Brevo: el HTML va en el body). El remitente sale de
// BREVO_SENDER_EMAIL (debe ser verificado en Brevo, en un dominio autenticado).
@Injectable()
export class BrevoEmailService {
  private readonly logger = new Logger('Brevo');

  constructor(private readonly config: ConfigService) {}

  async send({ to, subject, html, text }: SendEmailInput): Promise<SendEmailResult> {
    const apiKey = this.config.get<string>('BREVO_API_KEY');
    const senderEmail = this.config.get<string>('BREVO_SENDER_EMAIL') ?? 'noreply@recallyah.com';
    const senderName = this.config.get<string>('BREVO_SENDER_NAME') ?? 'Recallyah';

    if (!apiKey) {
      this.logger.error('BREVO_API_KEY no configurada; no se envía el correo.');
      return { ok: false, error: 'email-not-configured' };
    }

    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          textContent: text,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        this.logger.error(`Brevo respondió ${res.status}: ${body}`);
        return { ok: false, error: `brevo-${res.status}` };
      }

      const data = (await res.json()) as { messageId?: string };
      this.logger.log(`Correo enviado a ${to} (messageId: ${data.messageId ?? '—'})`);
      return { ok: true, id: data.messageId };
    } catch (e) {
      this.logger.error('Error de red llamando a Brevo', e as Error);
      return { ok: false, error: 'network' };
    }
  }
}
