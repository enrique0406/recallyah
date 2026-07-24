// Acredita monedas a una cuenta de preview, vía ledger (idempotente) + balance.
// Correr desde backend/ para que dotenv tome el DATABASE_URL de .env:
//   node scripts/grant-preview-coins.mjs
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const EMAIL = 'review@recallyah.com';
const GRANTS = [
  { currency: 'geckcoin', amount: 5000 },
  { currency: 'gcoin', amount: 1000 },
];
// Versionar la clave permite re-otorgar a propósito cambiando el sufijo; con la
// misma clave, correr dos veces NO acredita doble (unique userId+idempotencyKey).
const KEY_TAG = 'preview-grant:2026-07-24';

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({ where: { email: EMAIL }, select: { id: true } });
  if (!user) throw new Error(`No existe la cuenta ${EMAIL}. Registrala primero.`);

  for (const { currency, amount } of GRANTS) {
    const idempotencyKey = `${KEY_TAG}:${currency}`;
    await prisma.$transaction(async (tx) => {
      const yaHecho = await tx.coinLedger.findUnique({
        where: { userId_idempotencyKey: { userId: user.id, idempotencyKey } },
        select: { id: true },
      });
      if (yaHecho) {
        console.log(`= ${currency}: ya acreditado antes (${idempotencyKey}), sin cambios.`);
        return;
      }
      await tx.coinLedger.create({
        data: { userId: user.id, currency, delta: amount, reason: 'preview_grant', idempotencyKey },
      });
      await tx.coinBalance.upsert({
        where: { userId_currency: { userId: user.id, currency } },
        create: { userId: user.id, currency, amount },
        update: { amount: { increment: amount } },
      });
      console.log(`+ ${currency}: +${amount} acreditado.`);
    });
  }

  const saldos = await prisma.coinBalance.findMany({
    where: { userId: user.id },
    select: { currency: true, amount: true },
  });
  console.log('Saldo final:', Object.fromEntries(saldos.map((s) => [s.currency, s.amount])));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error('ERROR:', e.message);
    await prisma.$disconnect();
    process.exit(1);
  });
