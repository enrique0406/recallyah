// Prueba local: cada correo de ADMIN_BILLING_EMAILS entra a /admin con ADMIN_INITIAL_PASSWORD,
// y una cuenta que no está en la lista recibe 403.
require('dotenv/config');
const API = process.env.CHECK_API ?? 'http://localhost:8787';
const mask = (e) => e.replace(/(.).*@/, '$1***@');

async function login(email, password) {
  const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const j = await r.json().catch(() => ({}));
  void j;
  // La sesión va en cookies.
  const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  return { status: r.status, cookie };
}

(async () => {
  const pass = process.env.ADMIN_INITIAL_PASSWORD;
  const emails = (process.env.ADMIN_BILLING_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
  for (const e of emails) {
    const l = await login(e, pass);
    const me = l.cookie ? await fetch(`${API}/admin/metrics/summary`, { headers: { cookie: l.cookie } }) : null;
    console.log(mask(e), 'login', l.status, 'admin', me?.status, me ? (await me.text()).slice(0, 120) : '');
  }
})();
