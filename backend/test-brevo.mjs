// Prueba de envío transaccional vía la API HTTP de Brevo.
// Uso:  node test-brevo.mjs <email-destino>
// Carga las variables BREVO_* desde el .env de esta misma carpeta (backend).
import { readFileSync } from 'node:fs';

// --- Cargar .env (parse simple KEY="value") relativo a este archivo ---
const env = {};
try {
  const raw = readFileSync(new URL('./.env', import.meta.url), 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trimStart().startsWith('#')) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {
  /* sin .env → caemos a process.env */
}
const get = (k) => env[k] ?? process.env[k];

const to = process.argv[2];
if (!to) {
  console.error('Uso: node test-brevo.mjs <email-destino>');
  process.exit(1);
}

const apiKey = get('BREVO_API_KEY');
const senderEmail = get('BREVO_SENDER_EMAIL') ?? 'noreply@recallyah.com';
const senderName = get('BREVO_SENDER_NAME') ?? 'Recallyah';

if (!apiKey) {
  console.error('❌ Falta BREVO_API_KEY en el .env del backend.');
  process.exit(1);
}

console.log(`Remitente: ${senderName} <${senderEmail}>`);
console.log(`Destino:   ${to}`);
console.log('Llamando a https://api.brevo.com/v3/smtp/email ...\n');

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
    subject: '🦎 Prueba de Brevo — Recallyah',
    htmlContent:
      '<h2 style="font-family:sans-serif">Funciona ✅</h2><p style="font-family:sans-serif">Envío transaccional de prueba desde Recallyah vía Brevo.</p>',
    textContent: 'Funciona. Envío transaccional de prueba desde Recallyah vía Brevo.',
  }),
});

const body = await res.text();
console.log(`HTTP status: ${res.status} ${res.statusText}`);
console.log(`Respuesta Brevo: ${body}`);

if (res.ok) {
  let id;
  try {
    id = JSON.parse(body).messageId;
  } catch {
    /* respuesta sin JSON */
  }
  console.log(`\n✅ Enviado. messageId: ${id ?? '(sin id)'}`);
} else {
  console.log('\n❌ Brevo rechazó el envío (ver respuesta arriba).');
  process.exit(1);
}
