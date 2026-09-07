import { Injectable } from '@nestjs/common';
import type { PendingEvent } from './notification.repository.port';
import type {
  DueHabitInfo,
  NotificationCategory,
  UserHabitContext,
} from './notification.types';

// Revalidación del feed in-app.
//
// El motor decide y persiste un evento con una FOTO de las cifras del momento
// (`params`). El feed puede mostrarlo minutos u horas después — y entre medio el
// usuario pudo borrar, archivar, editar o completar hábitos. Este servicio toma
// el evento pendiente + el contexto RECIÉN construido y:
//
//   · recomputa las cifras contra el estado vivo, o
//   · devuelve null si la premisa del aviso ya no se cumple (hábito borrado, día
//     ya completo, puntos ya alcanzados...). Un aviso sin premisa NO se envía:
//     mejor nada que un número falso.
//
// Las categorías "de momento" (milestone, skin_unlock, winback) no tienen cifras
// que envejezcan y pasan tal cual.

export interface RevalidatedCopy {
  i18nKey: string;
  params: Record<string, string | number>;
}

// Categorías cuyas cifras dependen del estado vivo del usuario. Las demás
// (milestone, skin_unlock, winback) celebran un hecho puntual y no envejecen.
export const VOLATILE_NOTIFICATION_CATEGORIES: ReadonlySet<NotificationCategory> =
  new Set<NotificationCategory>([
    'morning',
    'streak_saver',
    'weekly',
    'habit_counter',
    'day_end',
    'evolution',
    'skin_teaser',
  ]);

const VOLATILE = VOLATILE_NOTIFICATION_CATEGORIES;

@Injectable()
export class NotificationRevalidatorService {
  // Devuelve el copy a renderizar (i18nKey + params frescos) o null para descartar.
  revalidate(
    event: PendingEvent,
    ctx: UserHabitContext,
    dueHabitsById: Map<string, DueHabitInfo>,
  ): RevalidatedCopy | null {
    if (!VOLATILE.has(event.category)) {
      return { i18nKey: event.i18nKey, params: event.params };
    }

    const subject = event.subjectItemId
      ? dueHabitsById.get(event.subjectItemId)
      : undefined;

    switch (event.category) {
      case 'habit_counter': {
        // El hábito con contador tiene que seguir vivo, ser de contador y no
        // estar terminado.
        if (!subject || !subject.isCounter || subject.doneFully) return null;
        if (subject.done >= subject.target) return null;
        return {
          i18nKey: event.i18nKey,
          params: {
            habit: subject.text,
            done: subject.done,
            target: subject.target,
            remaining: subject.target - subject.done,
          },
        };
      }

      case 'streak_saver': {
        // Si el hábito que queríamos salvar ya se hizo (o se borró), o la racha
        // dejó de estar en juego, no hay nada que avisar.
        if (!subject || subject.doneFully) return null;
        if (ctx.streak < 3) return null;
        return {
          i18nKey: event.i18nKey,
          params: {
            streak: ctx.streak,
            habit: subject.text,
            done: ctx.doneToday,
            total: ctx.totalToday,
          },
        };
      }

      case 'day_end': {
        if (ctx.pendingToday <= 0) return null; // ya no queda nada pendiente hoy
        return {
          i18nKey: event.i18nKey,
          params: {
            pending: ctx.pendingToday,
            done: ctx.doneToday,
            total: ctx.totalToday,
          },
        };
      }

      case 'morning': {
        if (ctx.totalToday === 0) return null; // hoy no toca ningún hábito
        const habit =
          subject && !subject.doneFully ? subject.text : (ctx.topPendingHabit ?? '');
        // La v4 nombra el hábito: sin uno válido, cae a la v1 (genérica).
        const i18nKey =
          !habit && event.i18nKey.endsWith('.v4')
            ? 'notifications.morning.v1'
            : event.i18nKey;
        return {
          i18nKey,
          params: { total: ctx.totalToday, streak: ctx.streak, habit },
        };
      }

      case 'weekly': {
        if (ctx.weeklyTotal === 0) return null;
        // El bucket (low/mid/high) se recalcula: el copy tiene que casar con el
        // ratio de AHORA, no con el del domingo a las 18:00.
        const ratio = ctx.weeklyDone / ctx.weeklyTotal;
        const bucket = ratio >= 0.8 ? 'high' : ratio >= 0.4 ? 'mid' : 'low';
        return {
          i18nKey: `notifications.weekly.${bucket}`,
          params: { done: ctx.weeklyDone, total: ctx.weeklyTotal },
        };
      }

      case 'evolution': {
        if (ctx.pointsToNextPhase <= 0) return null; // ya evolucionó
        return {
          i18nKey: event.i18nKey,
          params: { points: ctx.pointsToNextPhase, phase: ctx.nextPhaseLabel },
        };
      }

      case 'skin_teaser': {
        if (ctx.pointsToNextGecko === null || ctx.pointsToNextGecko <= 0) return null;
        if (!ctx.nextGeckoName) return null;
        return {
          i18nKey: event.i18nKey,
          params: { points: ctx.pointsToNextGecko, gecko: ctx.nextGeckoName },
        };
      }

      default:
        return { i18nKey: event.i18nKey, params: event.params };
    }
  }
}
