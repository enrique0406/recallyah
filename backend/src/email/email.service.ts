import { Injectable, Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BrevoEmailService, type SendEmailResult } from './brevo.service';

// Cada correo transaccional = una plantilla HTML en ./templates + un asunto.
export type EmailTemplate =
  | 'welcome'
  | 'reset-password'
  | 'verify-email'
  | 'waitlist-welcome'
  | 'waitlist-access';

const SUBJECTS: Record<EmailTemplate, string> = {
  welcome: '¡Tu cuenta está lista! — Recallyah',
  'reset-password': 'Restablecé tu contraseña — Recallyah',
  'verify-email': 'Verificá tu correo — Recallyah',
  'waitlist-welcome': 'Tu lugar está reservado — Recallyah',
  'waitlist-access': '¡Ya puedes entrar a Recallyah! 🎉',
};

// Servicio reutilizable: carga la plantilla, reemplaza {{PLACEHOLDERS}} y la
// manda por Brevo. Una sola pieza para todos los correos del producto.
@Injectable()
export class EmailService {
  private readonly logger = new Logger('Email');
  private readonly cache = new Map<EmailTemplate, string>();

  constructor(private readonly brevo: BrevoEmailService) {}

  // Las plantillas se copian a dist/email/templates en el build (ver nest-cli.json).
  private load(template: EmailTemplate): string {
    const cached = this.cache.get(template);
    if (cached) return cached;
    const html = readFileSync(join(__dirname, 'templates', `${template}.html`), 'utf8');
    this.cache.set(template, html);
    return html;
  }

  async sendTemplate(
    template: EmailTemplate,
    to: string,
    vars: Record<string, string> = {},
  ): Promise<SendEmailResult> {
    let html: string;
    try {
      html = this.load(template);
    } catch (e) {
      this.logger.error(`No se pudo cargar la plantilla "${template}"`, e as Error);
      return { ok: false, error: 'template-not-found' };
    }

    // Reemplaza {{CLAVE}} por su valor; limpia placeholders no provistos.
    for (const [key, value] of Object.entries(vars)) {
      html = html.replaceAll(`{{${key}}}`, value ?? '');
    }
    html = html.replace(/\{\{[A-Z_]+\}\}/g, '');
    // Si no se pasó NOMBRE, el saludo queda "¡Hola, !" → lo dejamos limpio.
    html = html.replace(/Hola,\s*!/g, 'Hola!');

    return this.brevo.send({
      to,
      subject: SUBJECTS[template],
      html,
      text: htmlToText(html),
    });
  }
}

// Texto plano de respaldo (mejora la entregabilidad). Conversión simple del HTML.
function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|tr|div|h[1-6]|td|table)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
