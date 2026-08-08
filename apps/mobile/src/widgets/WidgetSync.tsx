import { useEffect, useRef } from "react";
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
import { connectionStreak } from "../domain/pet";
import { resolveWidgetTheme, type WidgetState } from "./resolveWidgetTheme";
import {
  applyNegativeThrottle,
  readNegativeStateCounter,
  writeNegativeStateCounter,
} from "./negativeStateThrottle";
import { getWidgetTheme } from "./themes";
import { SPRITE_ASSETS } from "./spriteAssets";
import { RecallyahStatusWidget } from "../../widgets/RecallyahStatusWidget";
import { eventsToday, resolveEventsWidget, type ResolvedEventsWidget } from "./resolveEventsWidget";
import { RecallyahEventsWidget } from "../../widgets/RecallyahEventsWidget";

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
    streak: connectionStreak(snapshot.appDays),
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
        },
      };
    }),
  );
}

// "HH:mm" -> Date de HOY a esa hora (mismo `now` que se le pasó, solo con la
// hora reemplazada). Boundary de un evento (endTime ?? startTime) usado como
// punto de corte de la próxima entrada del timeline.
function atTimeToday(base: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const at = new Date(base);
  at.setHours(h, m, 0, 0);
  return at;
}

/**
 * Widget 4×2 "próximo evento" (WIDGETS.md sección 11, concepto #2). A
 * diferencia del de racha, acá el timeline no tiene un único corte fijo
 * (22:00): se programa UNA entrada por cada evento restante de hoy, en el
 * instante en que termina (o empieza, si no tiene hora de fin) — ese es
 * justo el momento en que `resolveEventsWidget` pasa a mostrar el próximo,
 * así el widget rota solo sin que la app esté abierta.
 */
async function pushEventsToWidget(
  snapshot: DataSnapshot,
  now: Date,
  spriteUris: Map<string, string>,
  language: SupportedLanguage,
): Promise<void> {
  const events = eventsToday(snapshot.items, now);
  const nowResolved = resolveEventsWidget({ events, now }, language);
  const entries: { date: Date; resolved: ResolvedEventsWidget }[] = [{ date: now, resolved: nowResolved }];

  for (const ev of events) {
    const boundary = ev.endTime ?? ev.startTime;
    if (!boundary) continue;
    const at = atTimeToday(now, boundary);
    if (at.getTime() <= now.getTime()) continue; // ya pasó, no hace falta programar
    entries.push({ date: at, resolved: resolveEventsWidget({ events, now: at }, language) });
  }

  RecallyahEventsWidget.updateTimeline(
    entries.map((e) => ({
      date: e.date,
      props: {
        copy: e.resolved.copy,
        timeLabel: e.resolved.timeLabel,
        doneCount: e.resolved.doneCount,
        total: e.resolved.total,
        spriteUri: spriteUris.get("gko_atento"),
      },
    })),
  );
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
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot, enabled: authed });
  const { language } = useLanguage();
  const lastPushedAt = useRef<number>(0);

  useEffect(() => {
    if (!authed || !data) return;
    pushToWidget(data, new Date(), language).catch(() => {
      // Sin red / sin App Group todavía (dev client viejo sin el módulo
      // nativo): el próximo cambio de snapshot o foreground lo reintenta.
    });
    ensureSpritesInSharedStorage()
      .then((spriteUris) => pushEventsToWidget(data, new Date(), spriteUris, language))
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
      ensureSpritesInSharedStorage()
        .then((spriteUris) => pushEventsToWidget(data, new Date(), spriteUris, language))
        .catch(() => {});
      lastPushedAt.current = Date.now();
    });
    return () => sub.remove();
  }, [authed, data, language]);

  return null;
}
