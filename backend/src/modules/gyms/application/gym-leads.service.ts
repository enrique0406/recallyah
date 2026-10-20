import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const LEAD_STATUSES = ['pending', 'contacted', 'replied', 'demo', 'signed', 'rejected'] as const;
export const LEAD_FIELDS = ['country', 'name', 'city', 'contactName', 'phone', 'email', 'instagram', 'status', 'contactedAt', 'nextStep', 'notes', 'parentId'] as const;
export type LeadInput = Partial<Record<(typeof LEAD_FIELDS)[number], string | null>>;

// Hoja de seguimiento de gimnasios contactados. La ven y editan los dueños y los
// dos encargados regionales (CR y MX): ambos comparten la misma hoja.
@Injectable()
export class GymLeadsService {
  constructor(private readonly prisma: PrismaService) {}

  list(country?: string) {
    return this.prisma.gymLead.findMany({
      where: country ? { country } : undefined,
      orderBy: [{ createdAt: 'asc' }],
    });
  }

  create(input: LeadInput, email: string) {
    const data = this.clean(input);
    return this.prisma.gymLead.create({
      data: { ...data, name: data.name || 'Nuevo gimnasio', createdByEmail: email },
    });
  }

  async update(id: string, input: LeadInput, email: string) {
    const found = await this.prisma.gymLead.count({ where: { id } });
    if (!found) throw new NotFoundException('Fila no encontrada');
    if (input.parentId === id) throw new ForbiddenException('Una sede no puede colgar de sí misma');
    const data = this.clean(input);
    if ('name' in data && !data.name) delete data.name;
    return this.prisma.gymLead.update({ where: { id }, data: { ...data, updatedByEmail: email } });
  }

  async remove(id: string) {
    await this.prisma.gymLead.deleteMany({ where: { id } });
    return { ok: true };
  }

  private clean(input: LeadInput) {
    const out: Record<string, string | null> = {};
    for (const k of LEAD_FIELDS) {
      if (!(k in input)) continue;
      const raw = input[k];
      const v = typeof raw === 'string' ? raw.trim() : null;
      if (k === 'status') {
        if (v && (LEAD_STATUSES as readonly string[]).includes(v)) out.status = v;
      } else if (k === 'country') {
        const c = v?.toUpperCase();
        if (c === 'CR' || c === 'MX') out.country = c;
      } else if (k === 'contactedAt') {
        out.contactedAt = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
      } else {
        out[k] = v ? v.slice(0, k === 'notes' ? 1000 : k === 'nextStep' ? 300 : 120) : null;
      }
    }
    return out;
  }
}
