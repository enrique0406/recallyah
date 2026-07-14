/**
 * Regala Pro a una cuenta (proSource = 'grant'), o se lo quita.
 *
 * Es la vía para las cuentas que tienen que ser Pro sin pagar: las de prueba y la
 * del REVISOR de Apple (que va a rechazar la app si no puede ver las funciones de
 * pago). No hay endpoint HTTP para esto a propósito: `POST /auth/pro` quedó apagado
 * (ALLOW_SELF_SERVE_PRO), porque una ruta que regala Pro con una sesión cualquiera
 * es una ruta por la que nadie paga nunca.
 *
 * `proSource = 'grant'` protege a estas cuentas del cron de expiración: no tienen
 * suscripción que renovar, y sin la marca el barrido diario les apagaría el Pro.
 *
 * Uso:
 *   npx ts-node scripts/grant-pro.ts <email>            → le da Pro
 *   npx ts-node scripts/grant-pro.ts <email> --revocar  → se lo quita
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/shared/prisma/prisma.service';
import { PlanService } from '../src/modules/billing/application/plan.service';

async function main() {
  const email = process.argv[2];
  const revocar = process.argv.includes('--revocar');
  if (!email) throw new Error('Falta el email. Uso: grant-pro.ts <email> [--revocar]');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const prisma = app.get(PrismaService);
  const plan = app.get(PlanService);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No existe la cuenta ${email}`);

  // Quitarle el Pro a alguien que PAGÓ no se hace desde acá: eso lo maneja el ciclo
  // de vida de la suscripción (webhooks + barrido diario). Solo se bloquea ESE caso:
  // revocar una cuenta que ya no es Pro (proSource null) es un no-op inofensivo, no
  // un error.
  if (revocar && user.proSource === 'purchase') {
    throw new Error(
      `${email} tiene una SUSCRIPCIÓN pagada (proSource='purchase'). El Pro de pago lo maneja el ciclo de vida de la tienda, no este script.`,
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: revocar
      ? { isPro: false, proSource: null }
      : { isPro: true, proSource: 'grant' },
  });

  // Congela el exceso (al revocar) o descongela todo (al regalar).
  await plan.syncPlan(user.id);

  const congelados = await prisma.item.count({
    where: { userId: user.id, frozenAt: { not: null } },
  });
  console.log(
    revocar
      ? `${email} vuelve a Free. Items congelados: ${congelados} (no se borró nada).`
      : `${email} ahora es Pro (grant). Items congelados: ${congelados}.`,
  );

  await app.close();
}

main().catch((e) => {
  console.error(String(e instanceof Error ? e.message : e));
  process.exit(1);
});
