import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

// Reportes de contenido generado por la IA. La política de contenido de Google
// Play pide que el usuario pueda marcar un resultado ofensivo o incorrecto desde
// la app. Por ahora esto solo persiste el caso (no hay moderación automática):
// el valor está en tener el input y el output guardados para poder revisarlos.
@Injectable()
export class AiReportService {
  private readonly logger = new Logger(AiReportService.name);

  constructor(private readonly prisma: PrismaService) {}

  async report(
    userId: string,
    input: { inputText: string; output?: string; reason?: string },
  ): Promise<{ ok: true }> {
    await this.prisma.aiReport.create({
      data: {
        userId,
        inputText: input.inputText,
        // El cliente manda el output como string; lo guardamos parseado si es
        // JSON válido, y como texto plano si no lo es (nunca perder el reporte
        // por un problema de formato).
        output: input.output ? this.parse(input.output) : undefined,
        reason: input.reason?.trim() || null,
      },
    });
    this.logger.warn(`Reporte de contenido de IA del usuario ${userId}`);
    return { ok: true };
  }

  private parse(raw: string): Prisma.InputJsonValue {
    try {
      return JSON.parse(raw) as Prisma.InputJsonValue;
    } catch {
      return { raw };
    }
  }
}
