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
  | 'waitlist-access'
  | 'gym-invite';

const SUBJECTS: Record<EmailTemplate, string> = {
  welcome: '¡Tu cuenta está lista! — Recallyah',
  'reset-password': 'Restablecé tu contraseña — Recallyah',
  'verify-email': 'Verificá tu correo — Recallyah',
  'waitlist-welcome': 'Tu lugar está reservado — Recallyah',
  'waitlist-access': '¡Ya puedes entrar a Recallyah! 🎉',
  'gym-invite': 'Lo invitaron a Recallyah Board',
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

  // Aviso interno (sin plantilla): alguien entró al panel admin.
  async sendAdminLoginAlert(to: string, adminEmail: string, ip: string, userAgent: string): Promise<void> {
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const cuando = new Date().toLocaleString('es-CR', { timeZone: 'America/Costa_Rica' });
    const html = `<p>Entraron a <b>Recallyah Admin</b>.</p><ul><li>Cuenta: ${esc(adminEmail)}</li><li>Cuándo: ${esc(cuando)}</li><li>IP: ${esc(ip)}</li><li>Navegador: ${esc(userAgent)}</li></ul><p>Si no fue usted, cambie la contraseña de inmediato.</p>`;
    await this.brevo.send({
      to,
      subject: 'Entraron a Recallyah Admin',
      html,
      text: `Entraron a Recallyah Admin. Cuenta: ${adminEmail}. Cuándo: ${cuando}. IP: ${ip}. Navegador: ${userAgent}.`,
    });
  }

  // Aviso interno (sin plantilla): alguien entró al panel de UN gimnasio
  // (Recallyah Board). Va al dueño, sin importar quién entró — así se enteran si
  // alguien usa su panel sin que esperaran que lo hiciera.
  async sendGymLoginAlert(
    to: string,
    info: { gymName: string; staffName: string | null; staffEmail: string; role: string; ip: string; userAgent: string },
  ): Promise<void> {
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const cuando = new Date().toLocaleString('es-CR', { timeZone: 'America/Costa_Rica' });
    const quien = info.staffName ? `${info.staffName} (${info.staffEmail})` : info.staffEmail;
    const html = `<p>Entraron al panel de <b>${esc(info.gymName)}</b> en Recallyah Board.</p><ul><li>Cuenta: ${esc(quien)}</li><li>Rol: ${esc(info.role)}</li><li>Cuándo: ${esc(cuando)}</li><li>IP: ${esc(info.ip)}</li><li>Navegador: ${esc(info.userAgent)}</li></ul><p>Si no reconoce esta entrada, revise el personal del gimnasio en Recallyah Admin.</p>`;
    await this.brevo.send({
      to,
      subject: `Entraron al panel de ${info.gymName}`,
      html,
      text: `Entraron al panel de ${info.gymName} en Recallyah Board. Cuenta: ${quien}. Rol: ${info.role}. Cuándo: ${cuando}. IP: ${info.ip}. Navegador: ${info.userAgent}.`,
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
