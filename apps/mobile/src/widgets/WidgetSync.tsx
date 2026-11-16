import { useEffect, useRef, useMemo } from "react";
import { AppState } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import { widgetsDirectory } from "expo-widgets";
import type { DataSnapshot, Item } from "@recallyah/schemas";

import { useAuth } from "../auth/AuthContext";
import type { SupportedLanguage } from "../i18n/config";
import { useLanguage } from "../i18n/LanguageProvider";
import { SNAPSHOT_KEY, fetchSnapshot } from "../features/habits/api";
import { todayProgress } from "../domain/metrics";
import { connectionStreak, streakDays } from "../domain/pet";
import { resolveWidgetTheme, type WidgetState } from "./resolveWidgetTheme";
import {
  applyNegativeThrottle,
  readNegativeStateCounter,
  writeNegativeStateCounter,
} from "./negativeStateThrottle";
import { getWidgetTheme } from "./themes";
import { SPRITE_ASSETS, SPRITE_ASPECT_RATIOS } from "./spriteAssets";
import { RecallyahStatusWidget } from "../../widgets/RecallyahStatusWidget";
import { HABIT_MAP_EMPTY_LABEL, resolveWidgetLanguage } from "./copy";
import {
  CALENDAR_WIDGET_DEEP_LINK,
  habitMapDeepLink,
  STREAK_WIDGET_DEEP_LINK,
  TODAY_EVENTS_WIDGET_DEEP_LINK,
} from "./deepLink";
import {
  resolveHabitMapWidget,
  getSelectedHabitMapItemId,
  setSelectedHabitMapItemId,
  type ResolvedHabitMapWidget,
} from "./resolveHabitMapWidget";
import { resolveWidgetPalette, type WidgetPalette } from "./resolveWidgetPalette";
import { RecallyahHabitMapWidget, type RecallyahHabitMapProps } from "../../widgets/RecallyahHabitMapWidget";
import { resolveStreakWidget } from "./resolveStreakWidget";
import { RecallyahStreakWidget } from "../../widgets/RecallyahStreakWidget";
import { resolveCalendarWidget } from "./resolveCalendarWidget";
import { RecallyahCalendarWidget } from "../../widgets/RecallyahCalendarWidget";
import { eventsToday, resolveTodayEventsWidget } from "./resolveTodayEventsWidget";
import { RecallyahTodayEventsWidget } from "../../widgets/RecallyahTodayEventsWidget";
import { fetchOwnSnapshot, withoutGymItems } from "./ownEvents";

const DAY_CLOSE_HOUR = 22;

// Copia los 26 sprites del catálogo a widgetsDirectory (App Group compartido
// con la extensión de widget) UNA sola vez por proceso — son estáticos, no
// hace falta re-copiarlos en cada snapshot. Mismo patrón que
// ensureImageInSharedStorage del ejemplo oficial de expo-widgets.
let spriteUrisPromise: Promise<Map<string, string>> | null = null;
function ensureSpritesInSharedStorage(): Promise<Map<string, string>> {
  if (!spriteUrisPromise) {
    spriteUrisPromise = (async () => {
      const uris = new Map<string, string>();
      for (const [name, assetModule] of Object.entries(SPRITE_ASSETS)) {
        const dest = new File(widgetsDirectory, `${name}.png`);
        if (!dest.exists) {
          const asset = await Asset.fromModule(assetModule).downloadAsync();
          await new File(asset.localUri!).copy(dest);
        }
        uris.set(name, dest.uri);
      }
      return uris;
    })();
  }
  return spriteUrisPromise;
}

function habitsTotalOf(items: Item[]): number {
  return items.filter((it) => it.isHabit && !it.archived).length;
}

function buildState(snapshot: DataSnapshot, now: Date): WidgetState {
  const progress = todayProgress(snapshot.items, snapshot.completions);
  return {
    streak: connectionStreak(streakDays(snapshot.appDays, snapshot.streakSaves)),
    everUsedApp: snapshot.appDays.length > 0,
    doneToday: progress.done,
    scheduledToday: progress.total,
    habitsTotal: habitsTotalOf(snapshot.items),
    now,
  };
}

async function pushToWidget(snapshot: DataSnapshot, now: Date, language: SupportedLanguage): Promise<void> {
  const spriteUris = await ensureSpritesInSharedStorage();
  const counter = await readNegativeStateCounter();

  const nowState = buildState(snapshot, now);
  const nowRaw = resolveWidgetTheme(nowState, language);
  const throttled = applyNegativeThrottle(nowRaw, counter, now);
  const nowResolved = throttled.resolved;

  // Entrada para las 22:00 de HOY (si todavía no pasaron): mismo snapshot de
  // hábitos/racha, proyectado a esa hora, para que el widget cambie solo sin
  // que la app esté abierta (WIDGETS.md sección 8, "Actualización desde la
  // app" / updateTimeline).
  const dayCloseAt = new Date(now);
  dayCloseAt.setHours(DAY_CLOSE_HOUR, 0, 0, 0);
  const entries = [{ date: now, resolved: nowResolved }];
  if (dayCloseAt.getTime() > now.getTime()) {
    const closeRaw = resolveWidgetTheme(buildState(snapshot, dayCloseAt), language);
    // Ojo con doble conteo: axo_offline (el único tema negativo alcanzable
    // hoy) no depende de la hora, así que si el estado crudo es el mismo que
    // "now" esto es EL MISMO estado negativo, no uno nuevo — se reusa la
    // decisión de throttle de "now" en vez de llamar applyNegativeThrottle
    // de nuevo, que contaría dos veces un solo día contra el límite semanal.
    const closeResolved = closeRaw.themeId === nowRaw.themeId ? nowResolved : closeRaw;
    entries.push({ date: dayCloseAt, resolved: closeResolved });
  }

  writeNegativeStateCounter(throttled.counter);

  // updateSnapshot() internamente hace updateTimeline([{now, props}]), así
  // que llamarlo DESPUÉS borraría la entrada de las 22:00 — por eso todo pasa
  // por un único updateTimeline con las 1-2 entradas juntas.
  //
  // Se resuelve el tema COMPLETO acá (JS normal, con getWidgetTheme en scope)
  // y se mandan los campos ya resueltos (bgTop/bgBottom/textColor/halo) como
  // props planas — la función "widget" de RecallyahStatusWidget se reevalúa
  // en la extensión con scope limitado a props/environment, así que no puede
  // llamar getWidgetTheme/getWidgetThemeOrDefault ella misma (ver nota
  // grande al principio de widgets/RecallyahStatusWidget.tsx).
  RecallyahStatusWidget.updateTimeline(
    entries.map((e) => {
      const theme = getWidgetTheme(e.resolved.themeId);
      return {
        date: e.date,
        props: {
          bgTop: theme.bgTop,
          bgBottom: theme.bgBottom,
          textColor: theme.textTone === "light" ? "#FFFFFF" : "#241E30",
          copy: e.resolved.copy,
          haloColor: theme.halo?.color,
          haloR: theme.halo?.r,
          spriteUri: spriteUris.get(theme.sprite),
          spriteRatio: SPRITE_ASPECT_RATIOS[theme.sprite] ?? 1,
        },
      };
    }),
  );
}

function habitMapProps(
  resolved: ResolvedHabitMapWidget,
  emptyLabel: string,
  palette: WidgetPalette,
): RecallyahHabitMapProps {
  const paletteProps = {
    surface: palette.surface,
    border: palette.border,
    cardLip: palette.cardLip,
    text: palette.text,
    heat0: palette.heat0,
    heat1: palette.heat1,
    heat2: palette.heat2,
    heat3: palette.heat3,
  };
  if (resolved.empty) {
    return {
      ...paletteProps,
      empty: true,
      emptyLabel,
      itemName: "",
      levels: [],
      targets: [],
      deepLink: "recallyah:///",
    };
  }
  return {
    ...paletteProps,
    empty: false,
    emptyLabel,
    itemName: resolved.itemName,
    tagColor: resolved.tagColor,
    tagInk: resolved.tagInk,
    levels: [...resolved.levels],
    targets: [...resolved.targets],
    deepLink: habitMapDeepLink(resolved.itemId),
  };
}

// Widget 4×2 "Mapa del hábito": sin corte programado más allá de `now` — a
// diferencia del de racha (22:00) o el viejo de eventos (por evento), este no
// tiene una transición de estado puntual que valga la pena anticipar; el
// próximo cambio de snapshot o foreground ya lo refresca. El hábito elegido
// a mano en Ajustes (getSelectedHabitMapItemId) y la paleta real de la app
// (resolveWidgetPalette) se resuelven ACÁ, en JS normal — nunca dentro de la
// función "widget" (ver nota grande en RecallyahStatusWidget.tsx).
async function pushHabitMapToWidget(
  snapshot: DataSnapshot,
  now: Date,
  language: SupportedLanguage,
): Promise<void> {
  const [selectedItemId, palette] = await Promise.all([
    getSelectedHabitMapItemId(),
    resolveWidgetPalette(),
  ]);
  const resolved = resolveHabitMapWidget(snapshot.items, snapshot.completions, snapshot.tags, selectedItemId);
  // El hábito elegido a mano se borró o se archivó desde la última vez: la
  // selección guardada ya no resuelve a ese id (resolveHabitMapWidget cayó al
  // autoelegido) — se limpia sola para volver a "Automático", en vez de
  // quedar apuntando para siempre a un hábito que ya no existe.
  if (selectedItemId && (resolved.empty || resolved.itemId !== selectedItemId)) {
    void setSelectedHabitMapItemId(null);
  }
  const emptyLabel = HABIT_MAP_EMPTY_LABEL[language] ?? HABIT_MAP_EMPTY_LABEL.es;
  RecallyahHabitMapWidget.updateTimeline([
    { date: now, props: habitMapProps(resolved, emptyLabel, palette) },
  ]);
}

/**
 * Refresco puntual del widget "Mapa del hábito", para llamar desde afuera del
 * componente <WidgetSync/> (p.ej. la pantalla de Ajustes, justo después de
 * guardar una nueva selección de hábito) — sin esto, el cambio recién se
 * vería en el próximo cambio de snapshot o vuelta de segundo plano.
 */
export async function refreshHabitMapWidget(): Promise<void> {
  const [snapshot, language] = await Promise.all([fetchOwnSnapshot(), resolveWidgetLanguage()]);
  await pushHabitMapToWidget(snapshot, new Date(), language);
}

async function pushStreakToWidget(
  snapshot: DataSnapshot,
  now: Date,
  spriteUris: Map<string, string>,
  language: SupportedLanguage,
  palette: WidgetPalette,
): Promise<void> {
  const resolved = resolveStreakWidget(snapshot.appDays, now, language);
  RecallyahStreakWidget.updateTimeline([
    {
      date: now,
      props: {
        current: resolved.current,
        daysUnit: resolved.daysUnit,
        statusLabel: resolved.statusLabel,
        weekDots: [...resolved.weekDots],
        weekStartLabel: resolved.weekStartLabel,
        weekEndLabel: resolved.weekEndLabel,
        spriteUri: spriteUris.get("gko_campeon"),
        deepLink: STREAK_WIDGET_DEEP_LINK,
        surface: palette.surface,
        border: palette.border,
        cardLip: palette.cardLip,
        text: palette.text,
        textFaint: palette.textFaint,
        streak: palette.streak,
        streakText: palette.streakText,
      },
    },
  ]);
}

// Sin sprite: el Calendario real de la app (app/(tabs)/calendario.tsx) no
// tiene personaje — mismo criterio de fidelidad que el resto de este widget
// (ver RecallyahCalendarWidget.tsx).
async function pushCalendarToWidget(
  snapshot: DataSnapshot,
  now: Date,
  language: SupportedLanguage,
  palette: WidgetPalette,
): Promise<void> {
  const resolved = resolveCalendarWidget(snapshot.items, now, language);
  RecallyahCalendarWidget.updateTimeline([
    {
      date: now,
      props: {
        monthLabel: resolved.monthLabel,
        weekdayInitials: [...resolved.weekdayInitials],
        cells: [...resolved.cells],
        eventsToday: resolved.eventsToday,
        eventsTodayLabel: resolved.eventsTodayLabel,
        deepLink: CALENDAR_WIDGET_DEEP_LINK,
        surface: palette.surface,
        border: palette.border,
        cardLip: palette.cardLip,
        text: palette.text,
        textFaint: palette.textFaint,
        accent: palette.accent,
      },
    },
  ]);
}

/**
 * Widget 4×2 "Eventos de hoy": rutinas/hábitos de hoy (proyectados por día de
 * semana) + eventos de fecha fija, MISMO criterio que la agenda "Hoy" de
 * app/(tabs)/calendario.tsx — ver eventsToday() en resolveTodayEventsWidget.ts.
 * "Hecho" sale de las completions reales (igual que ItemCard), no de la hora:
 * sin corte programado por evento como antes (ese scheduling servía para
 * recalcular `hasPassed` a la hora exacta, que ya no existe) — el próximo
 * cambio de snapshot o vuelta de segundo plano ya lo refresca, mismo patrón
 * que el resto de los widgets 4×2.
 */
async function pushTodayEventsToWidget(
  snapshot: DataSnapshot,
  now: Date,
  language: SupportedLanguage,
  palette: WidgetPalette,
): Promise<void> {
  const events = eventsToday(snapshot.items, now);
  const resolved = resolveTodayEventsWidget(events, snapshot.completions, snapshot.tags, now, language);
  RecallyahTodayEventsWidget.updateTimeline([
    {
      date: now,
      props: {
        dateLabel: resolved.dateLabel,
        emptyCopy: resolved.emptyCopy,
        doneCount: resolved.doneCount,
        total: resolved.total,
        rows: [...resolved.rows],
        deepLink: TODAY_EVENTS_WIDGET_DEEP_LINK,
        surface: palette.surface,
        surface2: palette.surface2,
        border: palette.border,
        cardLip: palette.cardLip,
        text: palette.text,
        textFaint: palette.textFaint,
        accent: palette.accent,
        accentSoft: palette.accentSoft,
        accentText: palette.accentText,
        onAccent: palette.onAccent,
      },
    },
  ]);
}

/**
 * Empuja el estado del widget de racha a la extensión nativa cada vez que
 * cambia el snapshot (hábitos marcados, etc.) y al volver del segundo plano
 * (para agarrar el cruce de medianoche/22:00 con la app cerrada mientras
 * tanto). Mismo patrón que AppDaySync: sin fetch propio, lee la cache de
 * SNAPSHOT_KEY.
 */
export function WidgetSync() {
  const { status } = useAuth();
  const authed = status === "authed";
  const { data: rawData } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot, enabled: authed });
  // Los widgets son de los eventos propios: sin las rutinas del gimnasio.
  const data = useMemo(() => (rawData ? withoutGymItems(rawData) : undefined), [rawData]);
  const { language } = useLanguage();
  const lastPushedAt = useRef<number>(0);

  useEffect(() => {
    if (!authed || !data) return;
    pushToWidget(data, new Date(), language).catch(() => {
      // Sin red / sin App Group todavía (dev client viejo sin el módulo
      // nativo): el próximo cambio de snapshot o foreground lo reintenta.
    });
    pushHabitMapToWidget(data, new Date(), language).catch(() => {});
    Promise.all([ensureSpritesInSharedStorage(), resolveWidgetPalette()])
      .then(([spriteUris, palette]) => {
        const now = new Date();
        pushStreakToWidget(data, now, spriteUris, language, palette).catch(() => {});
        pushCalendarToWidget(data, now, language, palette).catch(() => {});
        pushTodayEventsToWidget(data, now, language, palette).catch(() => {});
      })
      .catch(() => {});
    lastPushedAt.current = Date.now();
  }, [authed, data, language]);

  useEffect(() => {
    if (!authed) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !data) return;
      // Evita reempujar en cada foreground si ya se hizo hace <1 min (p.ej.
      // volver de un permiso del sistema): igual se reintenta si falló antes.
      if (Date.now() - lastPushedAt.current < 60_000) return;
      pushToWidget(data, new Date(), language).catch(() => {});
      pushHabitMapToWidget(data, new Date(), language).catch(() => {});
      Promise.all([ensureSpritesInSharedStorage(), resolveWidgetPalette()])
        .then(([spriteUris, palette]) => {
          const now = new Date();
          pushStreakToWidget(data, now, spriteUris, language, palette).catch(() => {});
          pushCalendarToWidget(data, now, language, palette).catch(() => {});
          pushTodayEventsToWidget(data, now, language, palette).catch(() => {});
        })
        .catch(() => {});
      lastPushedAt.current = Date.now();
    });
    return () => sub.remove();
  }, [authed, data, language]);

  return null;
}
