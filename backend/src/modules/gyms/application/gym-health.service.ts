import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type GymQuestionType } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { GymContext } from '../infrastructure/http/gym.guard';
import { isDayKey } from '../domain/membership';
import { GymAuditService } from './gym-audit.service';

export interface QuestionInput {
  text: string;
  type: GymQuestionType;
  options?: string[] | null;
}

export interface MeasurementInput {
  date: string;
  weightKg?: number | null;
  bodyFatPct?: number | null;
  muscleMassKg?: number | null;
  bmi?: number | null;
  visceralFat?: number | null;
  notes?: string | null;
}

// Cuestionario inicial y mediciones InBody. Son datos de SALUD: solo los ve el
// personal del gym (GymGuard + permiso 'measurements'), nunca salen hacia otros
// gyms ni hacia el backoffice de Recallyah en el detalle.
@Injectable()
export class GymHealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: GymAuditService,
  ) {}

  // ── Preguntas del cuestionario ─────────────────────────────────────────────

  async listQuestions(gym: GymContext) {
    const qs = await this.prisma.gymQuestion.findMany({
      where: { gymId: gym.gymId, archivedAt: null },
      orderBy: { order: 'asc' },
    });
    return qs.map(questionDto);
  }

  async createQuestion(gym: GymContext, input: QuestionInput) {
    const last = await this.prisma.gymQuestion.aggregate({
      where: { gymId: gym.gymId },
      _max: { order: true },
    });
    const q = await this.prisma.gymQuestion.create({
      data: { gymId: gym.gymId, order: (last._max.order ?? -1) + 1, ...questionData(input) },
    });
    return questionDto(q);
  }

  async updateQuestion(gym: GymContext, id: string, input: QuestionInput) {
    await this.mustOwnQuestion(gym, id);
    const q = await this.prisma.gymQuestion.update({ where: { id }, data: questionData(input) });
    return questionDto(q);
  }

  /** Se oculta del cuestionario; las respuestas ya dadas se conservan. */
  async archiveQuestion(gym: GymContext, id: string) {
    const q = await this.mustOwnQuestion(gym, id);
    await this.prisma.gymQuestion.update({ where: { id }, data: { archivedAt: new Date() } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'question.archive', { text: q.text, questionId: id });
    return { ok: true };
  }

  async restoreQuestion(gym: GymContext, id: string) {
    const res = await this.prisma.gymQuestion.updateMany({
      where: { id, gymId: gym.gymId, archivedAt: { not: null } },
      data: { archivedAt: null },
    });
    if (res.count !== 1) throw new NotFoundException('Pregunta no encontrada');
    return { ok: true };
  }

  async reorderQuestions(gym: GymContext, ids: string[]) {
    const owned = await this.prisma.gymQuestion.count({ where: { id: { in: ids }, gymId: gym.gymId } });
    if (owned !== new Set(ids).size) throw new NotFoundException('Pregunta no encontrada');
    await this.prisma.$transaction(
      ids.map((id, order) => this.prisma.gymQuestion.update({ where: { id }, data: { order } })),
    );
    return { ok: true };
  }

  // ── Respuestas de un socio ─────────────────────────────────────────────────

  async answers(gym: GymContext, memberId: string) {
    await this.mustOwnMember(gym, memberId);
    const [questions, answers] = await Promise.all([
      this.listQuestions(gym),
      this.prisma.gymMemberAnswer.findMany({ where: { memberId } }),
    ]);
    const byQ = new Map(answers.map((a) => [a.questionId, a]));
    return questions.map((q) => ({
      question: q,
      value: byQ.get(q.id)?.value ?? '',
      updatedAt: byQ.get(q.id)?.updatedAt ?? null,
    }));
  }

  async saveAnswers(gym: GymContext, memberId: string, items: Array<{ questionId: string; value: string }>) {
    await this.mustOwnMember(gym, memberId);
    const ids = [...new Set(items.map((i) => i.questionId))];
    const owned = await this.prisma.gymQuestion.count({ where: { id: { in: ids }, gymId: gym.gymId } });
    if (owned !== ids.length) throw new NotFoundException('Pregunta no encontrada');
    await this.prisma.$transaction(
      items.map((i) =>
        this.prisma.gymMemberAnswer.upsert({
          where: { memberId_questionId: { memberId, questionId: i.questionId } },
          create: { memberId, questionId: i.questionId, value: i.value.trim() },
          update: { value: i.value.trim() },
        }),
      ),
    );
    return { ok: true };
  }

  // ── Mediciones InBody ──────────────────────────────────────────────────────

  async measurements(gym: GymContext, memberId: string) {
    await this.mustOwnMember(gym, memberId);
    const rows = await this.prisma.gymMeasurement.findMany({
      where: { memberId, gymId: gym.gymId, deletedAt: null },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(measurementDto);
  }

  async addMeasurement(gym: GymContext, memberId: string, input: MeasurementInput) {
    await this.mustOwnMember(gym, memberId);
    if (!isDayKey(input.date)) throw new BadRequestException('Fecha inválida');
    if (input.date > gym.today) throw new BadRequestException('La fecha no puede ser futura');
    const m = await this.prisma.gymMeasurement.create({
      data: {
        gymId: gym.gymId,
        memberId,
        date: input.date,
        weightKg: dec(input.weightKg),
        bodyFatPct: dec(input.bodyFatPct),
        muscleMassKg: dec(input.muscleMassKg),
        bmi: dec(input.bmi),
        visceralFat: dec(input.visceralFat),
        notes: input.notes?.trim() || null,
        createdByEmail: gym.email,
      },
    });
    return measurementDto(m);
  }

  async removeMeasurement(gym: GymContext, id: string) {
    const m = await this.prisma.gymMeasurement.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: null },
      select: { date: true, member: { select: { fullName: true } } },
    });
    if (!m) throw new NotFoundException('Medición no encontrada');
    await this.prisma.gymMeasurement.update({ where: { id }, data: { deletedAt: new Date() } });
    void this.audit.log(gym.gymId, gym.email, 'board', 'measurement.remove', { name: m.member.fullName, date: m.date, measurementId: id });
    return { ok: true };
  }

  async restoreMeasurement(gym: GymContext, id: string) {
    const res = await this.prisma.gymMeasurement.updateMany({
      where: { id, gymId: gym.gymId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    if (res.count !== 1) throw new NotFoundException('Medición no encontrada');
    return { ok: true };
  }

  // ── Interno ────────────────────────────────────────────────────────────────

  private async mustOwnMember(gym: GymContext, id: string) {
    const m = await this.prisma.gymMember.findFirst({
      where: { id, gymId: gym.gymId, deletedAt: null },
      select: { id: true },
    });
    if (!m) throw new NotFoundException('Cliente no encontrado');
  }

  private async mustOwnQuestion(gym: GymContext, id: string) {
    const q = await this.prisma.gymQuestion.findFirst({
      where: { id, gymId: gym.gymId, archivedAt: null },
      select: { id: true, text: true },
    });
    if (!q) throw new NotFoundException('Pregunta no encontrada');
    return q;
  }
}

function questionData(input: QuestionInput) {
  const options =
    input.type === 'CHOICE' ? (input.options ?? []).map((o) => o.trim()).filter(Boolean) : null;
  if (input.type === 'CHOICE' && (!options || options.length < 2)) {
    throw new BadRequestException('Una pregunta de opciones necesita al menos 2 opciones');
  }
  return {
    text: input.text.trim(),
    type: input.type,
    options: options ?? Prisma.DbNull,
  };
}

function questionDto(q: { id: string; text: string; type: GymQuestionType; options: Prisma.JsonValue; order: number }) {
  return {
    id: q.id,
    text: q.text,
    type: q.type,
    options: Array.isArray(q.options) ? (q.options as string[]) : [],
    order: q.order,
  };
}

function dec(n: number | null | undefined): Prisma.Decimal | null {
  return n === null || n === undefined ? null : new Prisma.Decimal(n);
}

function num(d: Prisma.Decimal | null): number | null {
  return d === null ? null : Number(d);
}

function measurementDto(m: {
  id: string;
  date: string;
  weightKg: Prisma.Decimal | null;
  bodyFatPct: Prisma.Decimal | null;
  muscleMassKg: Prisma.Decimal | null;
  bmi: Prisma.Decimal | null;
  visceralFat: Prisma.Decimal | null;
  notes: string | null;
  createdByEmail: string;
}) {
  return {
    id: m.id,
    date: m.date,
    weightKg: num(m.weightKg),
    bodyFatPct: num(m.bodyFatPct),
    muscleMassKg: num(m.muscleMassKg),
    bmi: num(m.bmi),
    visceralFat: num(m.visceralFat),
    notes: m.notes,
    by: m.createdByEmail,
  };
}
