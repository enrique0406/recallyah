import { Inject, Injectable } from '@nestjs/common';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import { ListCompletionsUseCase } from '../../completions/application/use-cases/completion.use-cases';
import { GetPetUseCase } from '../../pet/application/use-cases/pet.use-cases';
import { ListAppDaysUseCase } from '../../app-days/application/use-cases/app-day.use-cases';
import { currentStreak, type CompletionLike } from '../../metrics/domain/metrics';
import { connectionStreak } from '../../../core/domain/connection-streak';
import type { ItemEntity } from '../../items/domain/item.entity';
import type { Weekday } from '../../../core/domain/types';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../domain/notification.repository.port';
import {
  GECKO_COUNT,
  GECKO_LABELS,
  GECKO_SEQUENCE,
  GECKO_SPAN,
  MILESTONES,
  normalizeLocale,
  type DueHabitInfo,
  type UserHabitContext,
} from '../domain/notification.types';
import { localNow } from '../domain/tz';
import { PHASE_BOUNDS, withinGeckoPoints } from '../../../core/domain/pet-points';

// Fases del gecko: puntos acumulados por fase. Ya no es una copia local — se
// importa del dominio compartido, que es lo que usa el recálculo del servidor.
// Tenerlo duplicado acá era una forma barata de que los avisos de evolución
// midieran contra umbrales distintos a los de la app.

export interface BuiltContext {
  ctx: UserHabitContext;
  // Geckos recién desbloqueados que el servicio debe persistir (jamás se pierden).
  // Se siguen guardando en `user_skins`, ahora con el tipo ('mago') en vez del
  // umbral de racha ('7') que usaba el modelo viejo.
  newlyUnlockedSkins: string[];
  // Hábitos que tocan HOY, por id: le da al revalidador el estado vivo para
  // recomputar `habit_counter` / `streak_saver` o descartar el aviso si el
  // hábito ya no existe / se archivó / ya se completó.
  dueHabitsById: Map<string, DueHabitInfo>;
}

@Injectable()
export class ContextBuilderService {
  constructor(
    private readonly listItems: ListItemsUseCase,
    private readonly listCompletions: ListCompletionsUseCase,
    private readonly getPet: GetPetUseCase,
    private readonly listAppDays: ListAppDaysUseCase,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {}

  // Arma el contexto de decisión para un usuario, en SU hora local.
  async build(userId: string): Promise<BuiltContext | null> {
    const meta = await this.repo.getUserMeta(userId);
    if (!meta) return null;

    const [items, completions, pet, appDays, state, unlocked] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
      this.getPet.execute(userId),
      this.listAppDays.execute(userId),
      this.repo.getState(userId),
      this.repo.getUnlockedSkins(userId),
    ]);

    const now = localNow(meta.timezone);
    const todayWd = now.weekday as Weekday;
    const comps: CompletionLike[] = completions.map((c) => ({ itemId: c.itemId, day: c.day }));
    const doneDays = new Set(comps.map((c) => `${c.itemId}|${c.day}`));

    // Los CONGELADOS quedan fuera. Si no, el gecko le cobraría todos los días por
    // hábitos que el propio servidor no lo deja completar: figurarían como pendientes
    // para siempre, arruinarían el ratio hecho/total y romperían la promesa del
    // congelamiento ("no genera recordatorios ni notificaciones", plan.service.ts).
    const activeHabits = items.filter((it) => it.isHabit && !it.archived && !it.frozen);
    const dueHabits = activeHabits.filter((it) => isDueOn(it, todayWd));
    const dueHabitIds = new Set(dueHabits.map((it) => it.id));

    // Veces hechas hoy por hábito (los de contador van de 0..target).
    const todayCount = new Map<string, number>();
    for (const c of completions) {
      if (c.day === now.day) todayCount.set(c.itemId, c.count);
    }
    // Un hábito con contador (ej. "tomar agua" 9 veces) NO está hecho con una
    // sola marca: está hecho cuando llega a su meta. El modelo viejo miraba solo
    // si existía la fila, así que 1/9 contaba como completo.
    const targetOf = (it: ItemEntity) =>
      it.target?.type === 'daily' ? Math.max(1, it.target.count ?? 1) : 1;
    const isDoneFully = (it: ItemEntity) =>
      (todayCount.get(it.id) ?? 0) >= targetOf(it) ||
      (targetOf(it) === 1 && doneDays.has(`${it.id}|${now.day}`));

    const totalToday = dueHabits.length;
    const doneToday = dueHabits.filter(isDoneFully).length;
    const pendingToday = totalToday - doneToday;

    // Estado vivo de cada hábito de hoy, por id (para el revalidador del feed).
    const dueHabitsById = new Map<string, DueHabitInfo>();
    for (const it of dueHabits) {
      const target = targetOf(it);
      dueHabitsById.set(it.id, {
        text: it.text,
        isCounter: target > 1,
        target,
        done: target > 1 ? (todayCount.get(it.id) ?? 0) : isDoneFully(it) ? 1 : 0,
        doneFully: isDoneFully(it),
      });
    }

    // Hábito con contador a medias: el más lejos de su meta (más "avisable").
    let counterHabit: UserHabitContext['counterHabit'] = null;
    for (const it of dueHabits) {
      const target = targetOf(it);
      if (target <= 1) continue;
      const done = todayCount.get(it.id) ?? 0;
      if (done >= target) continue;
      if (!counterHabit || target - done > counterHabit.target - counterHabit.done) {
        counterHabit = { itemId: it.id, habit: it.text, done, target };
      }
    }

    // Silencio inteligente: ¿se completó TODO lo de hoy antes de mediodía local?
    // Requiere que cada completion de hoy tenga completedAt (filas viejas = null
    // → se tratan como false, no se suprime la notificación de tarde).
    let completedBeforeNoon = false;
    if (totalToday > 0 && doneToday === totalToday) {
      const todayComps = completions.filter(
        (c) => c.day === now.day && dueHabitIds.has(c.itemId),
      );
      completedBeforeNoon =
        todayComps.length === totalToday &&
        todayComps.every(
          (c) => c.completedAt != null && localNow(meta.timezone, c.completedAt).hour < 12,
        );
    }

    // Racha del usuario = la mejor entre sus hábitos (la que querría proteger).
    // Se ancla en el día LOCAL del usuario (now.day), igual que doneToday, para
    // no desincronizar con currentStreak de métricas (que usa la hora del server).
    let streak = 0;
    let topPending: { id: string; text: string; streak: number } | null = null;
    for (const h of activeHabits) {
      const s = tzCurrentStreak(h, comps, now.day);
      if (s > streak) streak = s;
      const pendingToday = dueHabits.includes(h) && !isDoneFully(h);
      if (pendingToday && (!topPending || s > topPending.streak)) {
        topPending = { id: h.id, text: h.text, streak: s };
      }
    }

    // OJO con la diferencia entre los dos contadores:
    //   `points`       = total acumulado de siempre. Es lo que manda en la COLECCIÓN
    //                    (cada GECKO_SPAN puntos se desbloquea el siguiente gecko).
    //   `withinPoints` = puntos DENTRO del gecko actual (0..GECKO_SPAN). Es lo que
    //                    manda en la FASE, que se reinicia con cada gecko nuevo.
    // Usar el total para la fase deja a cualquiera que pasó su primer gecko clavado
    // en "fase 3, faltan 0" para siempre. No se notaba mientras `puntos` estuvo en 0.
    const points = pet.puntos ?? 0;
    const withinPoints = withinGeckoPoints(points);
    const phaseIdx = phaseIndex(withinPoints); // 0..2
    const phaseStart = PHASE_BOUNDS[phaseIdx];
    const phaseEnd = PHASE_BOUNDS[phaseIdx + 1] ?? PHASE_BOUNDS[PHASE_BOUNDS.length - 1];
    const pointsToNextPhase = Math.max(0, phaseEnd - withinPoints);
    const phaseThreshold = Math.max(1, phaseEnd - phaseStart);
    // Solo el NÚMERO de fase: el copy ya pone la palabra ("Casi fase {phase}",
    // "phase {phase} and all"). Antes esto traía "fase 3" y el texto quedaba
    // "Casi fase fase 3" en los 5 idiomas.
    const nextPhaseLabel = String(Math.min(phaseIdx + 2, PHASE_BOUNDS.length - 1));

    // Días sin abrir la app.
    const daysAbsent = computeDaysAbsent(appDays, now.day);

    // Los milestones ("¡3 días!") celebran la racha de CONEXIÓN
    // (connectionStreak, días seguidos con la app abierta), no `streak`
    // (el máximo entre rachas por hábito, más abajo). Es la misma racha que
    // el usuario ve en Home y en los widgets — usar la otra hacía que el
    // gecko celebrara un número que no coincidía con lo que el usuario tenía
    // en pantalla.
    const connStreak = connectionStreak(appDays);

    // Hito alcanzado: aproximación v1 — si la racha actual es exactamente un
    // hito, se trata como recién alcanzado.
    // TODO(histórico-rachas): detectar "ayer" con precisión requiere guardar la
    // racha por día (o recomputar la racha al cierre de ayer) para no recelebrar
    // si el usuario mantiene la racha en el mismo valor varios días.
    const milestoneReachedYesterday = MILESTONES.includes(
      connStreak as (typeof MILESTONES)[number],
    )
      ? connStreak
      : null;

    // Colección de geckos: se desbloquean por PUNTOS (GECKO_SPAN cada uno),
    // arrancando por el que nació. El primero NO se celebra: ya lo tenía.
    const unlockedSet = new Set(unlocked);
    const order = geckoOrder(pet.tipo);
    const unlockedCount = pet.eclosionado
      ? Math.min(GECKO_COUNT, Math.floor(points / GECKO_SPAN) + 1)
      : 0;
    const unlockedGeckos = order.slice(0, unlockedCount);
    // Se persisten todos (incluido el de nacimiento) para no re-detectarlos,
    // pero solo se celebran los que vinieron después.
    const newlyUnlockedSkins = unlockedGeckos.filter((g) => !unlockedSet.has(g));
    const newlyCelebrable = unlockedGeckos.slice(1).filter((g) => !unlockedSet.has(g));
    const geckoUnlocked =
      newlyCelebrable.length > 0
        ? (GECKO_LABELS[newlyCelebrable[newlyCelebrable.length - 1]] ?? null)
        : null;

    const nextGecko = unlockedCount > 0 && unlockedCount < GECKO_COUNT ? order[unlockedCount] : null;
    const pointsToNextGecko = nextGecko ? Math.max(0, unlockedCount * GECKO_SPAN - points) : null;
    const nextGeckoName = nextGecko ? (GECKO_LABELS[nextGecko] ?? null) : null;

    // Resumen semanal (últimos 7 días locales sobre hábitos).
    const { weeklyDone, weeklyTotal } = weeklySummary(activeHabits, doneDays, now.day);

    const ctx: UserHabitContext = {
      userId,
      locale: normalizeLocale(meta.locale),
      timezone: meta.timezone,
      streak,
      doneToday,
      totalToday,
      completedBeforeNoon,
      pointsToNextPhase,
      phaseThreshold,
      nextPhaseLabel,
      daysAbsent,
      milestoneReachedYesterday,
      characterId: meta.characterId,
      localHour: now.hour,
      pointsToNextGecko,
      nextGeckoName,
      geckoUnlocked,
      pushesSentToday: state.pushesSentToday,
      topPendingHabit: topPending?.text ?? null,
      topPendingHabitId: topPending?.id ?? null,
      pendingToday,
      counterHabit,
      weeklyDone,
      weeklyTotal,
      variantCursor: state.variantCursor,
    };

    return { ctx, newlyUnlockedSkins, dueHabitsById };
  }
}

// Weekday (0=dom..6=sáb) de una clave "YYYY-MM-DD". Mediodía UTC evita bordes DST.
function dayKeyWeekday(key: string): Weekday {
  return new Date(`${key}T12:00:00Z`).getUTCDay() as Weekday;
}
function prevDayKey(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Racha actual anclada a un día LOCAL (todayKey), sobre claves de día (sin la
// hora del server). Espejo de metrics.currentStreak pero tz-consistente. Para
// days_per_week (racha por semanas, no por días) cae al cálculo de métricas: el
// borde de día no afecta el conteo semanal.
function tzCurrentStreak(
  item: ItemEntity,
  comps: CompletionLike[],
  todayKey: string,
): number {
  const target = item.target ?? { type: 'daily' as const };
  if (target.type === 'days_per_week') return currentStreak(item, comps);

  const days = new Set(comps.filter((c) => c.itemId === item.id).map((c) => c.day));
  const isTargetDay = (k: string) =>
    target.type === 'specific_days' ? (target.days ?? []).includes(dayKeyWeekday(k)) : true;

  let cursor = todayKey;
  // Si hoy es día objetivo y aún no se hizo, no rompe: arranca desde ayer.
  if (isTargetDay(cursor) && !days.has(cursor)) cursor = prevDayKey(cursor);

  let streak = 0;
  for (let i = 0; i < 400; i++) {
    if (isTargetDay(cursor)) {
      if (days.has(cursor)) streak++;
      else break;
    }
    cursor = prevDayKey(cursor);
  }
  return streak;
}

// Orden de la colección: arranca por el gecko que nació (espejo de geckoOrder
// del front). Sin gecko nacido, no hay colección.
function geckoOrder(first: string | null): string[] {
  if (!first) return [];
  return [first, ...GECKO_SEQUENCE.filter((g) => g !== first)];
}

function phaseIndex(points: number): number {
  if (points >= PHASE_BOUNDS[2]) return 2;
  if (points >= PHASE_BOUNDS[1]) return 1;
  return 0;
}

// ¿El hábito aplica hoy? daily/days_per_week → todos los días; specific_days →
// solo los días marcados. Sin target → diario.
function isDueOn(item: ItemEntity, weekday: Weekday): boolean {
  const t = item.target;
  if (!t || t.type === 'daily' || t.type === 'days_per_week') return true;
  if (t.type === 'specific_days') return (t.days ?? []).includes(weekday);
  return true;
}

function computeDaysAbsent(appDays: string[], today: string): number {
  if (appDays.includes(today)) return 0;
  if (appDays.length === 0) return 0;
  const last = [...appDays].sort().pop() as string;
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`);
  return Math.max(0, Math.round(ms / 86_400_000));
}

function weeklySummary(
  habits: ItemEntity[],
  doneDays: Set<string>,
  today: string,
): { weeklyDone: number; weeklyTotal: number } {
  let weeklyDone = 0;
  let weeklyTotal = 0;
  const base = Date.parse(`${today}T00:00:00Z`);
  const last7: string[] = [];
  for (let i = 0; i < 7; i++) {
    last7.push(new Date(base - i * 86_400_000).toISOString().slice(0, 10));
  }
  for (const h of habits) {
    // `days_per_week` (ej. "3 veces por semana, el día que sea"): la meta es
    // semanal, no diaria. Contarlo como "toca los 7 días" (lo que hace isDueOn)
    // inflaba el total → "0 de 7" cuando el objetivo real era 3. Se cuenta la
    // meta como total y los días hechos, topeados a la meta.
    if (h.target?.type === 'days_per_week') {
      const goal = Math.max(1, h.target.count ?? 1);
      const hits = last7.filter((k) => doneDays.has(`${h.id}|${k}`)).length;
      weeklyTotal += goal;
      weeklyDone += Math.min(goal, hits);
      continue;
    }
    for (const dayKey of last7) {
      const wd = dayKeyWeekday(dayKey);
      if (!isDueOn(h, wd)) continue;
      weeklyTotal++;
      if (doneDays.has(`${h.id}|${dayKey}`)) weeklyDone++;
    }
  }
  return { weeklyDone, weeklyTotal };
}
