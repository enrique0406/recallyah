/**
 * Backfill de `pet_states.puntos` y `pet_states.fase`.
 *
 * Por qué: hasta ahora los puntos del gecko se calculaban SOLO en el cliente
 * (`petPoints(completions) = completions.length`) y esta columna nunca se escribía —
 * quedaba en 0 para todo el mundo. El motor de notificaciones sí la leía, así que los
 * avisos de evolución y de "ya casi sale el próximo gecko" salían mal desde siempre.
 *
 * Ahora el servidor es la fuente de verdad y recalcula en cada marca. Este script
 * llena el histórico de quienes ya venían usando la app: sin él, un usuario con un año
 * de constancia arrancaría en 0 y su gecko volvería a fase 1.
 *
 * Es idempotente por construcción: no incrementa nada, RECALCULA desde el historial de
 * completions. Correrlo dos veces da el mismo resultado que correrlo una.
 *
 * Sobre la paridad: la fórmula nueva da 10 puntos por evento dentro del primer tramo y
 * los umbrales de fase se multiplicaron por 10 al mismo tiempo. Un usuario del plan
 * gratis (tope de 10 items) queda EXACTAMENTE en el mismo punto de progresión que
 * antes. Los únicos que retroceden en fase son los que hacían más de 10 eventos por
 * día, que es justo lo que la fórmula escalonada viene a corregir.
 *
 * `fase` se respeta en 0 para los huevos: se pueden acumular puntos antes de que el
 * gecko nazca (la eclosión pide 3 días de uso), pero fase 0 significa "sin nacer" y
 * escribir 1 ahí haría pasar por nacido a un huevo.
 *
 * Uso:  npx ts-node scripts/backfill-pet-points.ts [--dry]
 */
import { PrismaClient } from '@prisma/client';
import {
  geckoPhase,
  totalPoints,
  withinGeckoPoints,
} from '../src/core/domain/pet-points';

const prisma = new PrismaClient();
const DRY = process.argv.includes('--dry');

async function main() {
  const usuarios = await prisma.user.findMany({ select: { id: true, email: true } });
  console.log(`${usuarios.length} usuarios${DRY ? ' (DRY RUN: no se escribe nada)' : ''}\n`);

  let conPuntos = 0;
  let sinCambios = 0;

  for (const u of usuarios) {
    // Una agrupación por día y usuario: los tramos se aplican POR DÍA, así que no
    // alcanza con contar todas las completions juntas.
    const porDia = await prisma.completion.groupBy({
      by: ['day'],
      where: { userId: u.id },
      _count: { _all: true },
    });

    const puntos = totalPoints(porDia.map((d) => d._count._all));
    const actual = await prisma.petState.findUnique({
      where: { userId: u.id },
      select: { puntos: true, fase: true, eclosionado: true },
    });

    const fase = actual?.eclosionado ? geckoPhase(withinGeckoPoints(puntos)) : 0;

    if (actual?.puntos === puntos && actual?.fase === fase) {
      sinCambios++;
      continue;
    }

    const eventos = porDia.reduce((acc, d) => acc + d._count._all, 0);
    console.log(
      `  ${u.email}: ${eventos} eventos en ${porDia.length} días → ` +
        `${actual?.puntos ?? 0} pts (fase ${actual?.fase ?? 0}) → ${puntos} pts (fase ${fase})`,
    );

    if (!DRY) {
      await prisma.petState.upsert({
        where: { userId: u.id },
        create: { userId: u.id, puntos, fase },
        update: { puntos, fase },
      });
    }
    if (puntos > 0) conPuntos++;
  }

  console.log(
    `\nListo. ${conPuntos} usuarios con puntos, ${sinCambios} ya estaban al día.` +
      (DRY ? '\n(DRY RUN: no se escribió nada. Correlo sin --dry para aplicar.)' : ''),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
