import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../../shared/prisma/prisma.service';

// Las rutinas que vienen de un gimnasio las administra SOLO el gimnasio (desde Recallyah Board):
// la persona las ve, las marca y entrena con ellas, pero no las edita, no las pausa ni las borra.
// Se valida en el servidor (no solo escondiendo botones) para que la app no pueda saltárselo.
export const GYM_MANAGED_MSG = 'Esta rutina la maneja tu gimnasio: solo ellos pueden cambiarla.';

export async function assertNotGymManaged(prisma: PrismaService, userId: string, itemId: string): Promise<void> {
  const it = await prisma.item.findFirst({ where: { id: itemId, userId }, select: { gymAssignmentId: true } });
  if (it?.gymAssignmentId) throw new ForbiddenException(GYM_MANAGED_MSG);
}
