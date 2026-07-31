/**
 * SOLO DEV. Simula el downgrade Pro → Free de un usuario para poder probar el
 * congelamiento (D4) sin cuentas de tienda: le mete una suscripción VENCIDA y
 * corre el MISMO barrido que ejecuta el cron diario (BillingService.expireStale),
 * con el AppModule real. No es un mock: es el código de producción.
 *
 * Uso: npx ts-node scripts/dev-simulate-downgrade.ts <email>
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/shared/prisma/prisma.service';
import { BillingService } from '../src/modules/billing/application/billing.service';

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error('Falta el email');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const prisma = app.get(PrismaService);
  const billing = app.get(BillingService);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No existe ${email}`);

  // Como si hubiera comprado y la suscripción se hubiera vencido ayer.
  const ayer = new Date(Date.now() - 24 * 3600 * 1000);
  await prisma.user.update({
    where: { id: user.id },
    data: { isPro: true, proSource: 'purchase' },
  });
  await prisma.subscription.upsert({
    where: { transactionId: `dev-${user.id}` },
    create: {
      userId: user.id,
      platform: 'google',
      source: 'google',
      productId: 'pro_monthly',
      transactionId: `dev-${user.id}`,
      purchaseToken: `dev-token-${user.id}`,
      status: 'active',
      expiresAt: ayer,
      autoRenewing: false,
    },
    update: { status: 'active', expiresAt: ayer, autoRenewing: false },
  });

  const antes = await prisma.item.count({ where: { userId: user.id, archived: false } });
  console.log(`Antes: isPro=true, ${antes} items activos, 0 congelados`);

  // El barrido REAL del cron.
  await billing.expireStale();

  const despues = await prisma.user.findUnique({
    where: { id: user.id },
    select: { isPro: true, proSource: true },
  });
  const congelados = await prisma.item.count({
    where: { userId: user.id, frozenAt: { not: null } },
  });
  const activos = await prisma.item.count({
    where: { userId: user.id, archived: false, frozenAt: null },
  });
  console.log(
    `Después: isPro=${despues?.isPro}, proSource=${despues?.proSource}, ${activos} activos, ${congelados} congelados`,
  );

  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
