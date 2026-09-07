// =============================================================
// Recallyah — Gecko Notification Engine (decider PURO)
// Decide QUÉ notificación enviar a cada usuario y CUÁNDO, aplicando:
//   1. Prioridad mañana: winback > skin_unlock > milestone > morning
//      Prioridad tarde:  streak_saver > evolution > skin_teaser
//   2. Cap duro: 2 push/día por usuario
//   3. Rotación de variantes sin repetición hasta agotar el pool
//   4. Silencio inteligente: día completado antes de mediodía => sin push tarde
//   5. La celebración de hito/skin SUSTITUYE al morning del día siguiente
//   6. i18n con fallback por personaje: el caller resuelve cada i18nKey con
//      el characterId del contexto (notifications.{characterId}.{key} →
//      notifications.default.{key}).
// Portado de gecko-notification.service.ts. Sin @Cron ni I/O: el scheduling y la
// persistencia viven en la capa de aplicación/infraestructura.
// =============================================================
import { Injectable } from '@nestjs/common';
import {
  DAY_END_FROM_HOUR,
  GECKO_TEASER_POINTS,
  MAX_PUSHES_PER_DAY,
  MILESTONES,
  VARIANT_POOLS,
  type GeckoNotification,
  type NotificationCategory,
  type UserHabitContext,
} from './notification.types';

@Injectable()
export class GeckoDeciderService {
  // ===== SLOT MAÑANA — decide entre winback | skin_unlock | milestone | morning
  decideMorningSlot(ctx: UserHabitContext): GeckoNotification | null {
    if (ctx.pushesSentToday >= MAX_PUSHES_PER_DAY) return null;
    if (ctx.totalToday === 0 && ctx.daysAbsent === 0) return null;

    // Win-back tiene su propio calendario (1, 3, 7, 14) y excluye lo demás.
    if (ctx.daysAbsent >= 1) {
      const tier = [14, 7, 3, 1].find((d) => ctx.daysAbsent === d);
      if (!tier) return null; // fuera de los días exactos: silencio
      return {
        category: 'winback',
        i18nKey: `notifications.winback.d${tier}`,
        params: { phase: ctx.nextPhaseLabel },
      };
    }

    // Gecko nuevo desbloqueado => sustituye al morning, igual que milestone.
    if (ctx.geckoUnlocked) {
      return {
        category: 'skin_unlock',
        i18nKey: 'notifications.skin_unlock.v1',
        params: { gecko: ctx.geckoUnlocked },
      };
    }

    // Hito alcanzado ayer => hoy solo celebración, nada de cobros.
    if (
      ctx.milestoneReachedYesterday &&
      MILESTONES.includes(ctx.milestoneReachedYesterday as (typeof MILESTONES)[number])
    ) {
      return {
        category: 'milestone',
        i18nKey: `notifications.milestone.d${ctx.milestoneReachedYesterday}`,
        params: {},
      };
    }

    const variant = this.nextVariant(ctx, 'morning');
    return {
      category: 'morning',
      i18nKey: `notifications.morning.v${variant}`,
      params: {
        total: ctx.totalToday,
        streak: ctx.streak,
        habit: ctx.topPendingHabit ?? '',
      },
      subjectItemId: ctx.topPendingHabitId ?? undefined,
    };
  }

  // ===== SLOT TARDE (19:00–21:00 local) — streak_saver | evolution | skin_teaser
  decideEveningSlot(ctx: UserHabitContext): GeckoNotification | null {
    if (ctx.pushesSentToday >= MAX_PUSHES_PER_DAY) return null;
    if (ctx.completedBeforeNoon) return null; // regla 4: hoy no molestamos
    if (ctx.daysAbsent >= 1) return null; // win-back vive en el slot de mañana

    const dayIncomplete = ctx.doneToday < ctx.totalToday;

    // Prioridad 0: el aviso más personalizado que tenemos — un hábito con
    // contador que quedó a medias ("te faltan 4 de 9 vasos de agua").
    if (ctx.counterHabit) {
      const { itemId, habit, done, target } = ctx.counterHabit;
      const variant = this.nextVariant(ctx, 'habit_counter');
      return {
        category: 'habit_counter',
        i18nKey: `notifications.habit_counter.v${variant}`,
        params: { habit, done, target, remaining: target - done },
        subjectItemId: itemId,
      };
    }

    // Prioridad 1: proteger racha (solo si hay algo que proteger).
    if (dayIncomplete && ctx.streak >= 3 && ctx.topPendingHabit) {
      const variant = this.nextVariant(ctx, 'streak_saver');
      return {
        category: 'streak_saver',
        i18nKey: `notifications.streak_saver.v${variant}`,
        params: {
          streak: ctx.streak,
          habit: ctx.topPendingHabit,
          done: ctx.doneToday,
          total: ctx.totalToday,
        },
        subjectItemId: ctx.topPendingHabitId ?? undefined,
      };
    }

    // Prioridad 2: evolución a <=15% del umbral.
    if (ctx.pointsToNextPhase > 0 && ctx.pointsToNextPhase <= ctx.phaseThreshold * 0.15) {
      const variant = this.nextVariant(ctx, 'evolution');
      return {
        category: 'evolution',
        i18nKey: `notifications.evolution.v${variant}`,
        params: { points: ctx.pointsToNextPhase, phase: ctx.nextPhaseLabel },
      };
    }

    // Prioridad 3: se acaba el día y quedan hábitos sueltos. El copy no lleva
    // cifras; params queda para analítica y para que el revalidador confirme que
    // sigue habiendo algo pendiente antes de mostrarlo.
    if (dayIncomplete && ctx.localHour >= DAY_END_FROM_HOUR) {
      const variant = this.nextVariant(ctx, 'day_end');
      return {
        category: 'day_end',
        i18nKey: `notifications.day_end.v${variant}`,
        params: {
          pending: ctx.pendingToday,
          done: ctx.doneToday,
          total: ctx.totalToday,
        },
      };
    }

    // Prioridad 4: el próximo gecko de la colección está a pocos puntos.
    if (
      ctx.pointsToNextGecko !== null &&
      ctx.pointsToNextGecko <= GECKO_TEASER_POINTS &&
      ctx.nextGeckoName
    ) {
      const variant = this.nextVariant(ctx, 'skin_teaser');
      return {
        category: 'skin_teaser',
        i18nKey: `notifications.skin_teaser.v${variant}`,
        params: { points: ctx.pointsToNextGecko, gecko: ctx.nextGeckoName },
      };
    }

    return null;
  }

  // ===== SLOT SEMANAL (domingo 18:00 local)
  decideWeeklySlot(ctx: UserHabitContext): GeckoNotification | null {
    // El cap también rige acá. Hoy `runSlotForUser` ya lo mira antes de construir
    // el contexto, pero este decider era el único de los tres que no lo chequeaba:
    // quien llame al decider directo (un test, un endpoint nuevo) no debería poder
    // saltarse el tope de 2/día sin darse cuenta.
    if (ctx.pushesSentToday >= MAX_PUSHES_PER_DAY) return null;
    if (ctx.weeklyTotal === 0) return null;
    const ratio = ctx.weeklyDone / ctx.weeklyTotal;
    const bucket = ratio >= 0.8 ? 'high' : ratio >= 0.4 ? 'mid' : 'low';
    return {
      category: 'weekly',
      i18nKey: `notifications.weekly.${bucket}`,
      params: { done: ctx.weeklyDone, total: ctx.weeklyTotal },
    };
  }

  // ===== Rotación de variantes (regla 3): avanza el cursor circularmente.
  // Muta ctx.variantCursor; el caller persiste y marca pushesSentToday++.
  private nextVariant(ctx: UserHabitContext, cat: NotificationCategory): number {
    const pool = VARIANT_POOLS[cat] ?? 1;
    const current = ctx.variantCursor[cat] ?? 0;
    const next = (current % pool) + 1;
    ctx.variantCursor[cat] = next;
    return next;
  }
}
