import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { TagRepository } from '../../domain/tag.repository.port';
import type { CreateTagData, TagEntity } from '../../domain/tag.entity';

@Injectable()
export class PrismaTagRepository implements TagRepository {
  constructor(private readonly prisma: PrismaService) {}

  // El UNIQUE(userId,name) y UNIQUE(userId,color) pueden lanzar P2002; lo mapea
  // el use-case a 'exists' / 'color-taken'.
  create(userId: string, data: CreateTagData): Promise<TagEntity> {
    return this.prisma.tag.create({
      data: {
        userId,
        name: data.name,
        color: data.color,
        ...(data.id ? { id: data.id } : {}),
      },
    });
  }

  async updateColor(userId: string, id: string, color: string): Promise<TagEntity> {
    await this.ensureOwned(userId, id);
    return this.prisma.tag.update({ where: { id }, data: { color } });
  }

  async updateSkin(userId: string, id: string, skinId: string | null): Promise<TagEntity> {
    await this.ensureOwned(userId, id);
    return this.prisma.tag.update({ where: { id }, data: { skinId } });
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.ensureOwned(userId, id);
    // ON DELETE CASCADE limpia las filas de item_tags (lo quita de los eventos).
    await this.prisma.tag.delete({ where: { id } });
  }

  findAllByUser(userId: string): Promise<TagEntity[]> {
    return this.prisma.tag.findMany({ where: { userId }, orderBy: { name: 'asc' } });
  }

  countByUser(userId: string): Promise<number> {
    return this.prisma.tag.count({ where: { userId } });
  }

  private async ensureOwned(userId: string, id: string): Promise<void> {
    const found = await this.prisma.tag.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Etiqueta no encontrada');
  }
}
