import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { localDayRange, localNow } from '../../core/domain/tz';
import { isDoneOn, isScheduledOn, weekStartOf } from '../../core/domain/day-schedule';
import { addDays, dayKeyToDate, toDayKey } from '../../core/domain/dates';
import { ChestsService } from '../chests/chests.service';
import { LeagueXpService } from '../ligas/application/league-xp.service';

// Desafíos de Hábitos (spec 3.3, catálogo de Claude aprobado por Oscar el 15 oct):
// cada día 3 DIARIOS al azar (pueden repetirse de un día a otro) y cada lunes 1
// SEMANAL. La elección es determinística por usuario y período (hash), así que no
// hay que guardarla. El progreso se calcula de los datos reales; al cumplirlo se
// reclama un cofre (común o morado). Lo que no se cumple vence sin castigo.
// Los de DÚO están en duo.service.ts.

type Premio = 'comun' | 'morado';
interface Def {
  id: string;
  periodo: 'dia' | 'semana';
  meta: number;
  premio: Premio;
}

export const DIARIOS: Def[] = [
  { id: 'D1', periodo: 'dia', meta: 1, premio: 'comun' }, // 1 rutina
  { id: 'D2', periodo: 'dia', meta: 2, premio: 'comun' }, // 2 rutinas
  { id: 'D3', periodo: 'dia', meta: 3, premio: 'comun' }, // 3 hábitos
  { id: 'D4', periodo: 'dia', meta: 1, premio: 'comun' }, // día perfecto (hábitos)
  { id: 'D5', periodo: 'dia', meta: 1, premio: 'morado' }, // todo lo de hoy
  { id: 'D6', periodo: 'dia', meta: 1, premio: 'comun' }, // hábito antes de las 9
  { id: 'D7', periodo: 'dia', meta: 2, premio: 'comun' }, // 2 hábitos antes de las 12
  { id: 'D8', periodo: 'dia', meta: 1, premio: 'comun' }, // hábito después de las 20
  { id: 'D9', periodo: 'dia', meta: 50, premio: 'comun' }, // 50 XP
  { id: 'D10', periodo: 'dia', meta: 80, premio: 'morado' }, // 80 XP
  { id: 'D11', periodo: 'dia', meta: 4, premio: 'comun' }, // 1 rutina + 3 hábitos
  { id: 'D12', periodo: 'dia', meta: 1, premio: 'comun' }, // todos los mini hábitos de una rutina
  { id: 'D13', periodo: 'dia', meta: 1, premio: 'comun' }, // hábito con temporizador
  { id: 'D14', periodo: 'dia', meta: 2, premio: 'comun' }, // hábitos de 2 etiquetas
  { id: 'D15', periodo: 'dia', meta: 10, premio: 'comun' }, // 10 geckoins
  { id: 'D16', periodo: 'dia', meta: 1, premio: 'comun' }, // completar un evento
  { id: 'D17', periodo: 'dia', meta: 1, premio: 'comun' }, // crear un evento para otro día
  { id: 'D18', periodo: 'dia', meta: 1, premio: 'comun' }, // escribir una nota
  { id: 'D19', periodo: 'dia', meta: 1, premio: 'comun' }, // completar algo hoy
  { id: 'D20', periodo: 'dia', meta: 10, premio: 'comun' }, // racha de 10
];

export const SEMANALES: Def[] = [
  { id: 'S1', periodo: 'semana', meta: 1000, premio: 'morado' }, // 1000 XP
  { id: 'S2', periodo: 'semana', meta: 50, premio: 'morado' }, // 50 rutinas
  { id: 'S3', periodo: 'semana', meta: 50, premio: 'morado' }, // 50 hábitos
  { id: 'S4', periodo: 'semana', meta: 3, premio: 'comun' }, // 3 días seguidos en la app
  { id: 'S5', periodo: 'semana', meta: 7, premio: 'morado' }, // un hábito los 7 días
  { id: 'S6', periodo: 'semana', meta: 5, premio: 'comun' }, // 5 rutinas
  { id: 'S7', periodo: 'semana', meta: 3, premio: 'comun' }, // 3 días perfectos
];

export const DIARIOS_POR_DIA = 3;

/** Elige n de la lista, fijo para (usuario, período). */
function pick<T>(list: T[], n: number, seed: string): T[] {
  const scored = list.map((x, i) => ({ x, h: createHash('sha1').update(`${seed}:${i}`).digest().readUInt32BE(0) }));
  return scored.sort((a, b) => a.h - b.h).slice(0, n).map((s) => s.x);
}

type ItemRow = {
  id: string;
  isHabit: boolean;
  date: string | null;
  days: unknown;
  repDurationMin: number | null;
  createdAt: Date;
  archived: boolean;
  targetType: string | null;
  targetCount: number | null;
  itemTags: { tag: { name: string } }[];
};
type CompRow = { itemId: string; day: string; count: number; completedAt: Date | null };

@Injectable()
export class DesafiosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chests: ChestsService,
    private readonly xp: LeagueXpService,
  ) {}

  async list(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
    const tz = user?.timezone ?? 'UTC';
    const hoy = localNow(tz).day;
    const lunes = weekStartOf(hoy);
    const activos = [
      ...pick(DIARIOS, DIARIOS_POR_DIA, `${userId}:${hoy}`).map((d) => ({ d, periodo: hoy })),
      ...pick(SEMANALES, 1, `${userId}:${lunes}`).map((d) => ({ d, periodo: lunes })),
    ];
    const ctx = await this.context(userId, tz, hoy, lunes);
    const reclamados = await this.prisma.chest.findMany({
      where: { userId, source: 'desafio', sourceKey: { in: activos.map((a) => `desafio:${a.d.id}:${a.periodo}`) } },
      select: { sourceKey: true },
    });
    const yaReclamados = new Set(reclamados.map((r) => r.sourceKey));
    return {
      desafios: activos.map(({ d, periodo }) => {
        const progreso = Math.min(d.meta, this.measure(d.id, ctx));
        return {
          id: d.id,
          periodo: d.periodo,
          clave: periodo,
          meta: d.meta,
          progreso,
          completo: progreso >= d.meta,
          reclamado: yaReclamados.has(`desafio:${d.id}:${periodo}`),
          premio: d.premio,
          vence: d.periodo === 'dia' ? localDayRange(hoy, tz).end.toISOString() : localDayRange(toDayKey(addDays(dayKeyToDate(lunes), 6)), tz).end.toISOString(),
        };
      }),
    };
  }

  /** Reclamar el cofre de un desafío cumplido (una vez por período). */
  async claim(userId: string, id: string) {
    const { desafios } = await this.list(userId);
    const d = desafios.find((x) => x.id === id);
    if (!d) throw new BadRequestException({ code: 'not-active', message: 'Ese desafío no está activo.' });
    if (!d.completo) throw new ConflictException({ code: 'not-done', message: 'Todavía no está cumplido.' });
    const chest = await this.chests.grant(userId, d.premio, 'desafio', `desafio:${d.id}:${d.clave}`);
    if (!chest) throw new ConflictException({ code: 'already', message: 'Ya lo reclamó.' });
    return { chest: { ...chest, source: 'desafio' } };
  }

  /** Medida SEMANAL de un usuario (para los dúos: se suma con la del compañero). */
  async weekly(userId: string, base: string): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
    const tz = user?.timezone ?? 'UTC';
    const hoy = localNow(tz).day;
    const ctx = await this.context(userId, tz, hoy, weekStartOf(hoy));
    return this.measure(base, ctx);
  }

  // ── Datos y medidas ──────────────────────────────────────────────────────

  private async context(userId: string, tz: string, hoy: string, lunes: string) {
    const domingo = toDayKey(addDays(dayKeyToDate(lunes), 6));
    const desde = lunes < hoy ? lunes : hoy;
    const [items, comps, stepComps, steps, notes, ledger, appDays, saves] = await Promise.all([
      this.prisma.item.findMany({
        where: { userId, deletedAt: null },
        select: {
          id: true,
          isHabit: true,
          date: true,
          days: true,
          repDurationMin: true,
          createdAt: true,
          archived: true,
          targetType: true,
          targetCount: true,
          itemTags: { select: { tag: { select: { name: true } } } },
        },
      }) as unknown as Promise<ItemRow[]>,
      this.prisma.completion.findMany({
        where: { userId, day: { gte: desde, lte: domingo }, count: { gt: 0 } },
        select: { itemId: true, day: true, count: true, completedAt: true },
      }) as unknown as Promise<CompRow[]>,
      this.prisma.routineStepCompletion.findMany({ where: { userId, day: hoy }, select: { stepId: true, count: true } }),
      this.prisma.routineStep.findMany({ where: { userId }, select: { id: true, itemId: true, sets: true } }),
      this.prisma.note.count({ where: { userId, createdAt: { gte: localDayRange(hoy, tz).start } } }),
      this.prisma.coinLedger.aggregate({
        where: { userId, reason: 'completion', idempotencyKey: { startsWith: `complete:${hoy}:` } },
        _sum: { delta: true },
      }),
      this.prisma.appDay.findMany({ where: { userId }, select: { day: true } }),
      this.prisma.streakSave.findMany({ where: { userId }, select: { day: true } }),
    ]);
    const [xpHoy, xpSemana] = await Promise.all([
      this.xp.xpBetween(userId, localDayRange(hoy, tz).start, localDayRange(hoy, tz).end),
      this.xp.xpBetween(userId, localDayRange(lunes, tz).start, localDayRange(domingo, tz).end),
    ]);
    return { tz, hoy, lunes, domingo, items, comps, stepComps, steps, notes, coinsHoy: ledger._sum.delta ?? 0, appDays, saves, xpHoy, xpSemana };
  }

  private measure(id: string, c: Awaited<ReturnType<DesafiosService['context']>>): number {
    const byId = new Map(c.items.map((i) => [i.id, i]));
    const veces = (i: ItemRow) => (i.targetType === 'daily' && i.targetCount && i.targetCount > 1 ? i.targetCount : 1);
    const done = (day: string) =>
      c.comps.filter((x) => x.day === day).flatMap((x) => {
        const it = byId.get(x.itemId);
        return it && x.count >= veces(it) ? [{ it, at: x.completedAt }] : [];
      });
    const hoyDone = done(c.hoy);
    const rutinas = (l: typeof hoyDone) => l.filter((x) => !x.it.isHabit && !x.it.date).length;
    const habitos = (l: typeof hoyDone) => l.filter((x) => x.it.isHabit).length;
    const hora = (at: Date | null) => (at ? localNow(c.tz, at).hour : -1);
    const compsLike = c.comps as unknown as never;
    const perfecto = (day: string, soloHabitos: boolean) => {
      const prog = c.items.filter(
        (i) => !i.archived && (soloHabitos ? i.isHabit : !i.date) && isScheduledOn(i as never, day, compsLike),
      );
      return prog.length > 0 && prog.every((i) => isDoneOn(i as never, day, compsLike));
    };
    const semana = Array.from({ length: 7 }, (_, k) => toDayKey(addDays(dayKeyToDate(c.lunes), k))).filter((d) => d <= c.hoy);
    switch (id) {
      case 'D1':
      case 'D2':
        return rutinas(hoyDone);
      case 'D3':
        return habitos(hoyDone);
      case 'D4':
        return perfecto(c.hoy, true) ? 1 : 0;
      case 'D5':
        return perfecto(c.hoy, false) ? 1 : 0;
      case 'D6':
        return hoyDone.filter((x) => x.it.isHabit && hora(x.at) >= 0 && hora(x.at) < 9).length;
      case 'D7':
        return hoyDone.filter((x) => x.it.isHabit && hora(x.at) >= 0 && hora(x.at) < 12).length;
      case 'D8':
        return hoyDone.filter((x) => x.it.isHabit && hora(x.at) >= 20).length;
      case 'D9':
      case 'D10':
        return c.xpHoy;
      case 'D11':
        return Math.min(1, rutinas(hoyDone)) + Math.min(3, habitos(hoyDone));
      case 'D12': {
        const porRutina = new Map<string, { total: number; hechos: number }>();
        for (const s of c.steps) {
          const e = porRutina.get(s.itemId) ?? { total: 0, hechos: 0 };
          e.total++;
          if ((c.stepComps.find((x) => x.stepId === s.id)?.count ?? 0) >= s.sets) e.hechos++;
          porRutina.set(s.itemId, e);
        }
        return [...porRutina.values()].some((e) => e.total > 0 && e.hechos === e.total) ? 1 : 0;
      }
      case 'D13':
        return hoyDone.filter((x) => x.it.isHabit && (x.it.repDurationMin ?? 0) > 0).length;
      case 'D14':
        return new Set(hoyDone.filter((x) => x.it.isHabit).flatMap((x) => x.it.itemTags.map((t) => t.tag.name))).size;
      case 'D15':
        return c.coinsHoy;
      case 'D16':
        return hoyDone.filter((x) => !!x.it.date).length;
      case 'D17':
        return c.items.filter((i) => !!i.date && i.date > c.hoy && localNow(c.tz, i.createdAt).day === c.hoy).length;
      case 'D18':
        return c.notes;
      case 'D19':
        return hoyDone.length > 0 ? 1 : 0;
      case 'D20':
        return this.streak(c);
      case 'S1':
        return c.xpSemana;
      case 'S2':
      case 'S6':
        return semana.reduce((a, d) => a + rutinas(done(d)), 0);
      case 'S3':
        return semana.reduce((a, d) => a + habitos(done(d)), 0);
      case 'S4': {
        const set = new Set(c.appDays.map((a) => a.day));
        let best = 0;
        let run = 0;
        for (const d of semana) {
          run = set.has(d) ? run + 1 : 0;
          best = Math.max(best, run);
        }
        return best;
      }
      case 'S5':
        return semana.filter((d) => habitos(done(d)) > 0).length;
      case 'S7':
        return semana.filter((d) => perfecto(d, true)).length;
      default:
        return 0;
    }
  }

  private streak(c: { appDays: { day: string }[]; saves: { day: string }[]; hoy: string }): number {
    const set = new Set([...c.appDays.map((a) => a.day), ...c.saves.map((s) => s.day)]);
    let cur = dayKeyToDate(c.hoy);
    if (!set.has(c.hoy)) cur = addDays(cur, -1);
    let n = 0;
    while (set.has(toDayKey(cur)) && n < 3650) {
      n++;
      cur = addDays(cur, -1);
    }
    return n;
  }
}
