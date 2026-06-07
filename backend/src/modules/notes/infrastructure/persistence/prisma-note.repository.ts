import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { NoteRepository } from '../../domain/note.repository.port';
import type { CreateNoteData, NoteEntity, NotePatch } from '../../domain/note.entity';

@Injectable()
export class PrismaNoteRepository implements NoteRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, data: CreateNoteData): Promise<NoteEntity> {
    return this.prisma.note.create({
      data: {
        userId,
        body: data.body,
        pinned: data.pinned ?? false,
        tag: data.tag ?? null,
        ...(data.id ? { id: data.id } : {}),
        ...(data.createdAt ? { createdAt: new Date(data.createdAt) } : {}),
        ...(data.updatedAt ? { updatedAt: new Date(data.updatedAt) } : {}),
      },
    });
  }

  async update(userId: string, id: string, patch: NotePatch): Promise<NoteEntity> {
    await this.ensureOwned(userId, id);
    return this.prisma.note.update({
      where: { id },
      data: {
        ...(patch.body !== undefined ? { body: patch.body } : {}),
        ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
        ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
      },
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.ensureOwned(userId, id);
    await this.prisma.note.delete({ where: { id } });
  }

  async togglePin(userId: string, id: string): Promise<NoteEntity> {
    const note = await this.prisma.note.findFirst({ where: { id, userId } });
    if (!note) throw new NotFoundException('Nota no encontrada');
    return this.prisma.note.update({
      where: { id },
      data: { pinned: !note.pinned },
    });
  }

  findAllByUser(userId: string): Promise<NoteEntity[]> {
    return this.prisma.note.findMany({
      where: { userId },
      orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
    });
  }

  private async ensureOwned(userId: string, id: string): Promise<void> {
    const found = await this.prisma.note.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Nota no encontrada');
  }
}
