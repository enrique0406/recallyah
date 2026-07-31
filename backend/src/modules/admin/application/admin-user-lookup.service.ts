import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface ResolvedAdminUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  isPro: boolean;
  proSource: string | null;
}

// Compartido por los endpoints de SOLO LECTURA del backoffice (subscription,
// profile): ahí se acepta email O id. Los que mutan plan/plata (grant-pro,
// revoke-pro) exigen el id ya resuelto y no pasan por acá — ver
// AdminBillingService.findUserOrThrow.
@Injectable()
export class AdminUserLookupService {
  constructor(private readonly prisma: PrismaService) {}

  async findByIdOrEmail(idOrEmail: string): Promise<ResolvedAdminUser> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ id: idOrEmail }, { email: idOrEmail }] },
      select: { id: true, email: true, name: true, createdAt: true, isPro: true, proSource: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }
}
