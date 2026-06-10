// Plantilla HTML del correo de confirmación de whitelist. TODO inline (sin
// plantillas de Brevo): tablas + estilos en línea para que se vea bien en Gmail
// y Outlook. Devuelve subject + html + texto plano de respaldo.

interface Params {
  email: string;
  appUrl?: string;
}

const NAVY = '#0d1016';
const GOLD = '#f6c453';

export function whitelistConfirmationEmail({ email, appUrl = 'https://recallyah.com' }: Params): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = '🦎 Ya estás dentro — bienvenido a la beta de Recallyah';

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${subject}</title>
</head>
<body style="margin:0; padding:0; background-color:#eef0f3; -webkit-font-smoothing:antialiased; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <!-- preheader oculto -->
  <div style="display:none; max-height:0; overflow:hidden; opacity:0;">
    Tu lugar en la beta de Recallyah está confirmado. Te avisamos apenas abramos.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef0f3;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px; max-width:100%; background-color:#ffffff; border-radius:18px; overflow:hidden; box-shadow:0 8px 30px rgba(13,16,22,0.10);">
          <!-- header -->
          <tr>
            <td style="background-color:${NAVY}; padding:36px 40px; text-align:center;">
              <span style="font-size:24px; font-weight:800; letter-spacing:-0.02em; color:#ffffff;">Recall<span style="color:${GOLD};">yah</span></span>
            </td>
          </tr>
          <!-- hero -->
          <tr>
            <td style="padding:44px 40px 8px 40px; text-align:center;">
              <div style="font-size:32px; line-height:1.15; font-weight:800; letter-spacing:-0.02em; color:#0d1016;">
                Ya estás dentro.
              </div>
              <div style="margin-top:14px; font-size:16px; line-height:1.55; color:#56606e;">
                Confirmamos tu lugar en la <strong style="color:#0d1016;">beta de Recallyah</strong>.
                Gracias por sumarte temprano.
              </div>
            </td>
          </tr>
          <!-- explicación -->
          <tr>
            <td style="padding:24px 40px 8px 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f7f9; border-radius:14px;">
                <tr>
                  <td style="padding:20px 22px; font-size:15px; line-height:1.6; color:#3a434f;">
                    Recallyah reúne tus <strong>rutinas, hábitos y notas</strong> en un solo sistema:
                    capturás rápido (incluso por voz con IA), organizás tu semana en el calendario y
                    mantenés tu constancia con una mascota de racha que evoluciona con vos.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- expectativa -->
          <tr>
            <td style="padding:18px 40px 6px 40px; text-align:center; font-size:15px; line-height:1.55; color:#56606e;">
              Estamos afinando los últimos detalles. <strong style="color:#0d1016;">Te escribimos a
              ${email}</strong> apenas abramos las puertas — vas a estar entre los primeros.
            </td>
          </tr>
          <!-- botón -->
          <tr>
            <td align="center" style="padding:26px 40px 40px 40px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" bgcolor="${GOLD}" style="border-radius:999px;">
                    <a href="${appUrl}" target="_blank" style="display:inline-block; padding:14px 34px; font-size:16px; font-weight:700; color:#2a1d00; text-decoration:none; border-radius:999px;">
                      Conocé Recallyah →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- footer -->
          <tr>
            <td style="background-color:#f6f7f9; padding:22px 40px; text-align:center; font-size:12px; line-height:1.5; color:#8a94a1;">
              Recibís este correo porque te anotaste en la whitelist de Recallyah con ${email}.<br />
              © 2026 Recallyah · Hecho para reducir el ruido mental.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'Ya estás dentro.',
    '',
    `Confirmamos tu lugar en la beta de Recallyah (${email}). Gracias por sumarte temprano.`,
    '',
    'Recallyah reúne tus rutinas, hábitos y notas en un solo sistema: capturás rápido (incluso por voz con IA), organizás tu semana y mantenés tu constancia con una mascota de racha.',
    '',
    'Te escribimos apenas abramos las puertas — vas a estar entre los primeros.',
    '',
    `Conocé Recallyah: ${appUrl}`,
  ].join('\n');

  return { subject, html, text };
}
