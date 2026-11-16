import { Prisma, type Item as PrismaItem, type HabitTargetType } from '@prisma/client';
import type { ItemData, ItemEntity } from '../../domain/item.entity';
import type { Weekday } from '../../../../core/domain/types';

// Fila con la relación item_tags incluida (cuando se pide con `include`).
type ItemRow = PrismaItem & { itemTags?: { tag: { name: string } }[] };

// Prisma row -> entidad de dominio (reconstituye days[] y HabitTarget aplanado).
// `tags` solo viene poblado cuando la consulta incluyó item_tags (listados);
// en create/update sale [] (los tags se setean por el endpoint dedicado).
export function toDomain(row: ItemRow): ItemEntity {
  return {
    id: row.id,
    userId: row.userId,
    text: row.text,
    startTime: row.startTime,
    endTime: row.endTime,
    reminderTime: row.reminderTime,
    date: row.date,
    days: (row.days as Weekday[] | null) ?? null,
    tag: row.tag,
    isHabit: row.isHabit,
    order: row.order,
    archived: row.archived,
    frozen: row.frozenAt !== null,
    fromGym: row.gymAssignmentId != null,
    createdAt: row.createdAt,
    repDurationMin: row.repDurationMin,
    target: row.targetType
      ? {
          type: row.targetType,
          count: row.targetCount ?? undefined,
          days: (row.targetDays as Weekday[] | null) ?? undefined,
        }
      : null,
    tags: row.itemTags?.map((it) => it.tag.name) ?? [],
  };
}

// Json nullable: undefined deja el valor; DbNull lo pone a NULL en SQL.
function jsonOrNull(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value == null ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}

// Datos de creación -> shape de Prisma.
export function toPrismaCreate(
  userId: string,
  data: ItemData,
): Prisma.ItemUncheckedCreateInput {
  return {
    userId,
    ...(data.id ? { id: data.id } : {}),
    ...(data.createdAt ? { createdAt: new Date(data.createdAt) } : {}),
    text: data.text ?? '', // create siempre trae text (validado por el DTO)
    startTime: data.startTime ?? null,
    endTime: data.endTime ?? null,
    reminderTime: data.reminderTime ?? null,
    date: data.date ?? null,
    days: jsonOrNull(data.days),
    tag: data.tag ?? null,
    isHabit: data.isHabit ?? false,
    order: data.order ?? 0,
    archived: data.archived ?? false,
    targetType: (data.target?.type as HabitTargetType | undefined) ?? null,
    targetCount: data.target?.count ?? null,
    targetDays: jsonOrNull(data.target?.days),
    repDurationMin: data.repDurationMin ?? null,
  };
}

// Patch parcial -> shape de Prisma (solo toca campos presentes).
export function toPrismaUpdate(patch: ItemData): Prisma.ItemUncheckedUpdateInput {
  const data: Prisma.ItemUncheckedUpdateInput = {};
  if (patch.text !== undefined) data.text = patch.text;
  if (patch.startTime !== undefined) data.startTime = patch.startTime;
  if (patch.endTime !== undefined) data.endTime = patch.endTime;
  if (patch.reminderTime !== undefined) data.reminderTime = patch.reminderTime;
  if (patch.date !== undefined) data.date = patch.date;
  if (patch.days !== undefined) data.days = jsonOrNull(patch.days);
  if (patch.tag !== undefined) data.tag = patch.tag;
  if (patch.isHabit !== undefined) data.isHabit = patch.isHabit;
  if (patch.order !== undefined) data.order = patch.order;
  if (patch.archived !== undefined) data.archived = patch.archived;
  if (patch.target !== undefined) {
    data.targetType = (patch.target?.type as HabitTargetType | undefined) ?? null;
    data.targetCount = patch.target?.count ?? null;
    data.targetDays = jsonOrNull(patch.target?.days);
  }
  if (patch.repDurationMin !== undefined) data.repDurationMin = patch.repDurationMin;
  return data;
}
