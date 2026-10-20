import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { AdminGuard } from '../../../../shared/auth/admin.guard';
import { AdminRoles } from '../../../../shared/auth/admin-roles.decorator';
import { PrismaService } from '../../../../shared/prisma/prisma.service';

// "Libro" (Mi historia): lectores del capítulo y sus respuestas. Solo dueño.
@Controller('admin/story')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminStoryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @AdminRoles('admin:owner')
  async overview() {
    const readers = await this.prisma.storyReader.findMany({
      orderBy: { createdAt: 'desc' },
      include: { events: { orderBy: { createdAt: 'asc' } } },
    });

    const rows = readers.map((r) => {
      // La última respuesta de cada pregunta gana (pueden cambiarla).
      const answers: Record<string, string> = {};
      for (const e of r.events) {
        if (e.type !== 'answer' || !e.payload || typeof e.payload !== 'object') continue;
        const p = e.payload as Record<string, unknown>;
        if (typeof p.questionId === 'string' && typeof p.value === 'string') {
          answers[p.questionId] = p.value;
        }
      }
      const has = (t: string) => r.events.some((e) => e.type === t);
      return {
        id: r.id,
        email: r.email,
        createdAt: r.createdAt,
        lastSeen: r.events.length ? r.events[r.events.length - 1].createdAt : r.createdAt,
        reached: has('reached_chapter'),
        finished: has('finished_chapter'),
        answers,
      };
    });

    return {
      totals: {
        readers: rows.length,
        reached: rows.filter((r) => r.reached).length,
        finished: rows.filter((r) => r.finished).length,
        answered: rows.filter((r) => Object.keys(r.answers).length > 0).length,
      },
      readers: rows,
    };
  }
}
