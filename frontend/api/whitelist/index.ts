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

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
}

// Correo de bienvenida con la identidad del landing: cabecera coral con puntos
// de marca (azul/dorado/crema), tarjeta crema y tipografía de marca. Sin icono.
const FONT = "'Bricolage Grotesque','Trebuchet MS',Verdana,sans-serif";
const BODY_FONT = "'Schibsted Grotesk',Helvetica,Arial,sans-serif";
const dot = (size: number, color: string) =>
  `<span style="display:inline-block;width:${size}px;height:${size}px;border-radius:50%;background:${color};margin:0 5px;vertical-align:middle;"></span>`;
const DOTS = `${dot(12, '#53C3F1')}${dot(9, '#F5B53F')}${dot(14, '#FFF1DC')}${dot(9, '#F5B53F')}${dot(12, '#53C3F1')}`;

// Escapa el nombre (llega del usuario) antes de meterlo en el HTML del correo.
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string
  ));

// Correo de bienvenida. Saludo personalizado con el nombre si lo dieron; si no,
// un "¡Hola!" genérico (fallback).
const welcomeHtml = (name: string) => {
  const hi = name ? `, ${escapeHtml(name)}` : '';
  return `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Schibsted+Grotesk:wght@400;600;700&display=swap" rel="stylesheet">
<title>Recallyah</title>
</head>
<body style="margin:0;padding:0;background-color:#FFF1DC;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFF1DC;margin:0;padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border-radius:22px;overflow:hidden;box-shadow:0 6px 0 rgba(142,47,75,0.14);">

      <tr><td style="background-color:#EF5A78;padding:32px 40px 28px;text-align:center;">
        <div style="margin-bottom:14px;line-height:1;">${DOTS}</div>
        <div style="font-family:${FONT};font-size:32px;font-weight:800;letter-spacing:-0.02em;color:#FFF1DC;">Recallyah</div>
      </td></tr>

      <tr><td style="padding:38px 40px 8px;">
        <p style="margin:0 0 10px;font-family:${BODY_FONT};font-size:16px;font-weight:600;color:#8E2F4B;line-height:1.5;">¡Hola${hi}!</p>
        <h1 style="margin:0 0 16px;font-family:${FONT};font-size:24px;font-weight:800;color:#2A1220;line-height:1.22;letter-spacing:-0.01em;">Tu lugar está reservado.</h1>
        <p style="margin:0 0 18px;font-family:${BODY_FONT};font-size:16px;color:#3a2630;line-height:1.6;">Gracias por sumarte a la lista de espera de <strong>Recallyah</strong>. Sos de los primeros: cuando abramos el acceso te avisamos por acá, para que entres antes que nadie.</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 22px;"><tr>
          <td style="background-color:#FFF1DC;border-left:4px solid #EF5A78;border-radius:10px;padding:16px 18px;">
            <p style="margin:0;font-family:${BODY_FONT};font-size:15px;color:#8E2F4B;line-height:1.6;">Recallyah junta tus <strong>hábitos, rutinas y notas</strong> en un solo lugar, con una mascota que crece cuando vos cumplís. Menos fricción, más constancia.</p>
          </td>
        </tr></table>
        <p style="margin:0;font-family:${BODY_FONT};font-size:16px;color:#3a2630;line-height:1.6;">No tenés que hacer nada más. Cuando tu lugar esté listo te llega un correo que dice <em>«ya podés entrar»</em>.</p>
      </td></tr>

      <tr><td style="padding:20px 40px 38px;">
        <p style="margin:0;font-family:${BODY_FONT};font-size:16px;color:#3a2630;line-height:1.6;">Nos vemos pronto,<br><strong style="color:#2A1220;">El equipo de Recallyah</strong></p>
      </td></tr>

      <tr><td style="background-color:#FBF0E2;padding:18px 40px;text-align:center;border-top:1px solid #f0e2cf;">
        <p style="margin:0;font-family:${BODY_FONT};font-size:12px;color:#a8907e;line-height:1.5;">Recibís este correo porque te sumaste a la lista de espera de Recallyah.<br>Si no fuiste vos, podés ignorarlo.</p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? safeJson(req.body) : asRecord(req.body);
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: 'Ingresá un correo válido.' });
  }
  // Campos opcionales del formulario de /whitelist (se guardan como atributos
  // del contacto). Se acotan para no meter basura en Brevo.
  const name = String(body.name ?? '').trim().slice(0, 60);
  const habit = String(body.habit ?? '').trim().slice(0, 40);
  const usesApp = String(body.usesApp ?? '').trim().slice(0, 80);

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ message: 'El servidor no tiene configurada la API de correo.' });
  }
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'noreply@recallyah.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'Recallyah';
  const listId = process.env.BREVO_LIST_ID ? Number(process.env.BREVO_LIST_ID) : undefined;
  const headers = { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' };

  // 1) Guardar el contacto (Brevo deduplica por email). updateEnabled evita el
  //    400 "Contact already exists" si ya estaba en la lista. Los campos extra
  //    van como ATRIBUTOS del contacto (deben existir en Brevo → Contactos →
  //    Atributos: FIRSTNAME es nativo; HABITO y USA_APP hay que crearlos). Si un
  //    atributo no existe, Brevo rechaza este POST pero el correo igual se manda.
  if (listId) {
    const attributes: Record<string, string> = {};
    if (name) attributes.FIRSTNAME = name;
    if (habit) attributes.HABITO = habit;
    if (usesApp) attributes.USA_APP = usesApp;
    try {
      await fetch('https://api.brevo.com/v3/contacts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email, listIds: [listId], updateEnabled: true, attributes }),
      });
    } catch {
      /* el correo es lo importante; no rompemos el alta por esto */
    }
  }

  // 2) Enviar el correo de bienvenida (transaccional), con saludo personalizado.
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email }],
        subject: 'Tu lugar está reservado — Recallyah',
        htmlContent: welcomeHtml(name),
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

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function safeJson(s: string): Record<string, unknown> {
  try {
    return asRecord(JSON.parse(s));
  } catch {
    return {};
  }
}
