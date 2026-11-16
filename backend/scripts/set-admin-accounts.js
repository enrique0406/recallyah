// Crea o actualiza las cuentas de Recallyah Admin: los correos de ADMIN_BILLING_EMAILS (en .env)
// con la contraseña de la variable ADMIN_INITIAL_PASSWORD. Uso:
//   ADMIN_INITIAL_PASSWORD=... node scripts/set-admin-accounts.js
require('dotenv/config');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

(async () => {
  const pass = process.env.ADMIN_INITIAL_PASSWORD;
  if (!pass || pass.length < 8) throw new Error('Falta ADMIN_INITIAL_PASSWORD (mínimo 8).');
  const emails = (process.env.ADMIN_BILLING_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  const prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash(pass, 12);
  for (const email of emails) {
    const u = await prisma.user.findUnique({ where: { email } });
    if (u) {
      await prisma.user.update({ where: { email }, data: { passwordHash, tokenVersion: { increment: 1 }, mustChangePassword: false } });
      console.log('actualizada:', email.replace(/(.).*@/, '$1***@'));
    } else {
      await prisma.user.create({ data: { email, passwordHash, name: email.split('@')[0] } });
      console.log('creada:', email.replace(/(.).*@/, '$1***@'));
    }
  }
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
