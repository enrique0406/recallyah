// Vercel Serverless Function — alta en la WAITLIST con Brevo (sin base de datos).
//   POST /api/whitelist  { email }  →  guarda el contacto en una lista de Brevo
//   (deduplica por correo) y envía el correo de bienvenida.
//
// Variables de entorno (Vercel → Project → Settings → Environment Variables):
//   BREVO_API_KEY       (obligatoria)  api key de Brevo (Transactional + Contacts)
//   BREVO_SENDER_EMAIL  (recomendada)  remitente verificado en Brevo
//   BREVO_SENDER_NAME   (opcional)     nombre del remitente (default "Recallyah")
//   BREVO_LIST_ID       (opcional)     id de la lista de contactos donde guardar

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Correo de bienvenida (mismo diseño que el del backend; saludo sin nombre).
const WELCOME_HTML = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f3ef;margin:0;padding:32px 0;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
      <tr><td style="background-color:#1f6f54;padding:32px 40px;text-align:center;">
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;letter-spacing:0.01em;color:#ffffff;">Recallyah</div>
      </td></tr>
      <tr><td style="padding:36px 40px 16px;">
        <p style="margin:0 0 18px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:20px;font-weight:600;color:#1a1a1a;line-height:1.35;">¡Hola! 👋</p>
        <p style="margin:0 0 18px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;color:#3a3a3a;line-height:1.6;">Gracias por unirte a la lista de espera de <strong>Recallyah</strong>. Ya tienes tu lugar reservado: serás de los primeros en entrar cuando abramos el acceso.</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr>
          <td style="background-color:#f0f7f3;border-left:3px solid #1f6f54;border-radius:8px;padding:16px 18px;">
            <p style="margin:0;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;color:#1f6f54;line-height:1.55;">Recallyah reúne tus hábitos, tareas y calendario en un solo lugar, para que tu día fluya sin que tengas que recordarlo todo.</p>
          </td>
        </tr></table>
        <p style="margin:0 0 18px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;color:#3a3a3a;line-height:1.6;">Te escribiremos en cuanto abramos el acceso. Por ahora no necesitas hacer nada: solo espera el correo que dice <em>"ya puedes entrar"</em>. 🙌</p>
      </td></tr>
      <tr><td style="padding:0 40px 36px;">
        <p style="margin:0;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;color:#3a3a3a;line-height:1.6;">Nos vemos pronto,<br><strong>El equipo de Recallyah</strong></p>
      </td></tr>
      <tr><td style="background-color:#faf9f6;padding:20px 40px;text-align:center;border-top:1px solid #eeece6;">
        <p style="margin:0;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;color:#999999;line-height:1.5;">Recibes este correo porque te uniste a la lista de espera de Recallyah.<br>Si no fuiste tú, puedes ignorarlo sin problema.</p>
      </td></tr>
    </table>
  </td></tr>
</table>`;

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body ?? {};
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: 'Ingresá un correo válido.' });
  }

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ message: 'El servidor no tiene configurada la API de correo.' });
  }
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'noreply@recallyah.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'Recallyah';
  const listId = process.env.BREVO_LIST_ID ? Number(process.env.BREVO_LIST_ID) : undefined;
  const headers = { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' };

  // 1) Guardar el contacto (Brevo deduplica por email). updateEnabled evita el
  //    400 "Contact already exists" si ya estaba en la lista.
  if (listId) {
    try {
      await fetch('https://api.brevo.com/v3/contacts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email, listIds: [listId], updateEnabled: true }),
      });
    } catch {
      /* el correo es lo importante; no rompemos el alta por esto */
    }
  }

  // 2) Enviar el correo de bienvenida (transaccional).
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email }],
        subject: '¡Ya estás en la lista! — Recallyah',
        htmlContent: WELCOME_HTML,
      }),
    });
    if (!r.ok) {
      console.error('Brevo email error', r.status, await r.text().catch(() => ''));
    }
  } catch (e) {
    console.error('Brevo email exception', e);
  }

  return res.status(201).json({
    ok: true,
    message: '¡Listo! Estás en la lista. Te enviamos un correo de confirmación.',
  });
}

function safeJson(s: string): any {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
