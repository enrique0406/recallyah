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
    if (ctx.pushesSentToday >= 2) return null;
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

    // Skin desbloqueado ayer => sustituye al morning, igual que milestone.
    if (ctx.skinUnlockedYesterday) {
      return {
        category: 'skin_unlock',
        i18nKey: 'notifications.skin_unlock.v1',
        params: { skin: ctx.skinUnlockedYesterday },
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
    };
  }

  // ===== SLOT TARDE (19:00–21:00 local) — streak_saver | evolution | skin_teaser
  decideEveningSlot(ctx: UserHabitContext): GeckoNotification | null {
    if (ctx.pushesSentToday >= 2) return null;
    if (ctx.completedBeforeNoon) return null; // regla 4: hoy no molestamos
    if (ctx.daysAbsent >= 1) return null; // win-back vive en el slot de mañana

    const dayIncomplete = ctx.doneToday < ctx.totalToday;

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

    // Prioridad 3: skin a <= 3 días de racha.
    if (ctx.daysToNextSkin !== null && ctx.daysToNextSkin <= 3 && ctx.nextSkinName) {
      const variant = this.nextVariant(ctx, 'skin_teaser');
      return {
        category: 'skin_teaser',
        i18nKey: `notifications.skin_teaser.v${variant}`,
        params: { days: ctx.daysToNextSkin, skin: ctx.nextSkinName },
      };
    }

    return null;
  }

  // ===== SLOT SEMANAL (domingo 18:00 local)
  decideWeeklySlot(ctx: UserHabitContext): GeckoNotification | null {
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
