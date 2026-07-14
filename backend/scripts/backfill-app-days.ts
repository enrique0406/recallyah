/**
 * Backfill de `app_days` a partir de `completions`.
 *
 * Por qué: hasta el fix del 2026-07-13, el ÚNICO cliente que registraba el día de
 * uso (`POST /app-days/touch`) era la WEB. Quien usaba solo el móvil no dejaba
 * fila, así que su racha de conexión se cortaba todos los días y nunca pasaba
 * de 1. Los días de uso de esa gente están perdidos en `app_days`, pero se pueden
 * deducir: un día con completions es, por definición, un día en que usó la app.
 *
 * Es idempotente (`skipDuplicates`): correrlo dos veces no duplica nada. Aplica a
 * TODOS los usuarios, no solo al que reportó el bug — el mismo agujero le pega a
 * cualquiera que use solo el celular hasta que el fix llegue en un build.
 *
 * Dos fuentes de evidencia, ambas irrefutables:
 *   1. `completions.day` — marcó un hábito ese día.
 *   2. `notification_events.openedAt` — ABRIÓ una notificación ese día. Hace falta
 *      porque hay días de uso sin una sola marca (entrar, mirar y salir), y con
 *      solo las completions esos días quedaban como huecos que cortaban la racha.
 *      `openedAt` es UTC: se convierte al día LOCAL del usuario con su timezone.
 *
 * NOTA: reconstruye días de uso reales, no los inventa. Un día en que abrió la app,
 * no marcó nada y no tocó ninguna notificación no dejó rastro en ninguna tabla y no
 * se puede recuperar.
 *
 * Uso:  npx ts-node scripts/backfill-app-days.ts [--dry]
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DRY = process.argv.includes('--dry');

// Día LOCAL ("YYYY-MM-DD") de un instante UTC, en la timezone del usuario.
function localDayOf(at: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(at);
  } catch {
    return at.toISOString().slice(0, 10); // timezone inválida → UTC
  }
}

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, timezone: true },
  });
  console.log(`${users.length} usuarios${DRY ? ' (DRY RUN: no escribe nada)' : ''}\n`);

  let totalNuevos = 0;

  for (const user of users) {
    // Evidencia 1: días con completions.
    const filas = await prisma.completion.findMany({
      where: { userId: user.id },
      select: { day: true },
      distinct: ['day'],
    });
    const diasConUso = new Set(filas.map((f) => f.day));

    // Evidencia 2: días en que abrió una notificación (openedAt en UTC → día local).
    const abiertas = await prisma.notificationEvent.findMany({
      where: { userId: user.id, openedAt: { not: null } },
      select: { openedAt: true },
    });
    for (const e of abiertas) {
      if (e.openedAt) diasConUso.add(localDayOf(e.openedAt, user.timezone));
    }

    // Días ya registrados.
    const yaRegistrados = new Set(
      (
        await prisma.appDay.findMany({
          where: { userId: user.id },
          select: { day: true },
        })
      ).map((d) => d.day),
    );

    const faltantes = [...diasConUso].filter((d) => !yaRegistrados.has(d));
    if (faltantes.length === 0) {
      console.log(`  ${user.email}: al día (${yaRegistrados.size} días ya registrados)`);
      continue;
    }

    if (!DRY) {
      await prisma.appDay.createMany({
        data: faltantes.map((day) => ({ userId: user.id, day })),
        skipDuplicates: true,
      });
    }
    totalNuevos += faltantes.length;
    console.log(
      `  ${user.email}: +${faltantes.length} días (tenía ${yaRegistrados.size}, queda con ${yaRegistrados.size + faltantes.length})`,
    );
  }

  console.log(`\n${DRY ? 'Se agregarían' : 'Agregados'} ${totalNuevos} días de uso en total.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
