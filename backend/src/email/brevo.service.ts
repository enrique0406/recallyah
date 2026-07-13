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

// Techo de la llamada HTTP a Brevo. Un correo que tarda más de 10s ya no va a
// llegar a tiempo para nadie, y mientras tanto retiene el proceso.
const HTTP_TIMEOUT_MS = 10_000;

// Transporte de bajo nivel: envío transaccional vía la API HTTP de Brevo (NO
// SMTP, NO plantillas de Brevo: el HTML va en el body). El remitente sale de
// BREVO_SENDER_EMAIL (debe ser verificado en Brevo, en un dominio autenticado).
@Injectable()
export class BrevoEmailService {
  private readonly logger = new Logger('Brevo');

  constructor(private readonly config: ConfigService) {}

  // SKIP_EMAILS: apaga TODO envío. Es para desarrollo: crear usuarios de prueba
  // dispara verificación + bienvenida a direcciones que no existen, lo que gasta
  // cuota de Brevo y genera rebotes que dañan la reputación del remitente.
  //
  // Se ignora en producción a propósito: un `.env` copiado de dev dejaría a los
  // usuarios reales sin correo de restablecer contraseña, y ese fallo sería
  // silencioso. Mejor gritar en los logs y mandar igual.
  private shouldSkip(): boolean {
    const raw = this.config.get<string>('SKIP_EMAILS')?.trim().toLowerCase();
    if (raw !== '1' && raw !== 'true') return false;
    if (this.config.get<string>('NODE_ENV') === 'production') {
      this.logger.error('SKIP_EMAILS está activo en producción: se IGNORA y el correo se envía.');
      return false;
    }
    return true;
  }

  async send({ to, subject, html, text }: SendEmailInput): Promise<SendEmailResult> {
    if (this.shouldSkip()) {
      this.logger.warn(`SKIP_EMAILS activo: NO se envía "${subject}" a ${to}.`);
      return { ok: false, error: 'email-skipped' };
    }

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
        // El `fetch` de Node no tiene timeout, y esta llamada es BLOQUEANTE:
        // `POST /auth/forgot-password` se cuelga con ella. Si Brevo se degrada,
        // sin esto la petición queda ocupando el proceso hasta que nginx corta.
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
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
