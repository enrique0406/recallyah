import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { requestWidgetUpdate } from "react-native-android-widget";
import type { DataSnapshot } from "@recallyah/schemas";

import { useAuth } from "../auth/AuthContext";
import { SNAPSHOT_KEY, fetchSnapshot } from "../features/habits/api";
import {
  resolveAndroidWidgetContent,
  resolveAndroidHabitMapContent,
  resolveAndroidStreakContent,
  resolveAndroidCalendarContent,
  resolveAndroidTodayEventsContent,
} from "./androidWidgetContent";
import { habitMapDeepLink } from "./deepLink";
import { WIDGET_FALLBACK_COLOR } from "./itemColor";
import { HABIT_MAP_SPAN } from "./resolveHabitMapWidget";
// Import CON el sufijo ".android": ver la misma nota en
// androidWidgetTaskHandler.android.tsx — `tsc` no hace resolución por
// plataforma como Metro, así que sin el sufijo puede tomar la versión SwiftUI.
import { RecallyahStatusWidget } from "../../widgets/RecallyahStatusWidget.android";
import { RecallyahHabitMapWidget } from "../../widgets/RecallyahHabitMapWidget.android";
import { RecallyahStreakWidget } from "../../widgets/RecallyahStreakWidget.android";
import { RecallyahCalendarWidget } from "../../widgets/RecallyahCalendarWidget.android";
import { RecallyahTodayEventsWidget } from "../../widgets/RecallyahTodayEventsWidget.android";

const STATUS_WIDGET_NAME = "RecallyahStatus";
const HABIT_MAP_WIDGET_NAME = "RecallyahHabitMap";
const STREAK_WIDGET_NAME = "RecallyahStreak";
const CALENDAR_WIDGET_NAME = "RecallyahCalendar";
const TODAY_EVENTS_WIDGET_NAME = "RecallyahTodayEvents";

async function pushToWidget(snapshot: DataSnapshot): Promise<void> {
  await requestWidgetUpdate({
    widgetName: STATUS_WIDGET_NAME,
    renderWidget: async (widgetInfo) => {
      const { themeId, copy } = await resolveAndroidWidgetContent(new Date(), snapshot);
      return (
        <RecallyahStatusWidget
          themeId={themeId}
          copy={copy}
          width={widgetInfo.width}
          height={widgetInfo.height}
        />
      );
    },
    widgetNotFound: () => {
      // Ninguna instancia en la pantalla de inicio todavía: nada que empujar.
    },
  });
}

async function pushHabitMapToWidget(snapshot: DataSnapshot): Promise<void> {
  await requestWidgetUpdate({
    widgetName: HABIT_MAP_WIDGET_NAME,
    renderWidget: async (widgetInfo) => {
      const resolved = await resolveAndroidHabitMapContent(new Date(), snapshot);
      return resolved.empty ? (
        <RecallyahHabitMapWidget
          empty
          emptyLabel={resolved.emptyLabel}
          itemName=""
          color={WIDGET_FALLBACK_COLOR}
          doneCount={0}
          total={HABIT_MAP_SPAN}
          levels={[]}
          deepLink="recallyah:///"
          width={widgetInfo.width}
          height={widgetInfo.height}
        />
      ) : (
        <RecallyahHabitMapWidget
          empty={false}
          emptyLabel=""
          itemName={resolved.itemName}
          color={resolved.color}
          doneCount={resolved.doneCount}
          total={resolved.total}
          levels={[...resolved.levels]}
          deepLink={habitMapDeepLink(resolved.itemId)}
          width={widgetInfo.width}
          height={widgetInfo.height}
        />
      );
    },
    widgetNotFound: () => {},
  });
}

async function pushStreakToWidget(snapshot: DataSnapshot): Promise<void> {
  await requestWidgetUpdate({
    widgetName: STREAK_WIDGET_NAME,
    renderWidget: async (widgetInfo) => {
      const resolved = await resolveAndroidStreakContent(new Date(), snapshot);
      return (
        <RecallyahStreakWidget
          current={resolved.current}
          daysUnit={resolved.daysUnit}
          statusLabel={resolved.statusLabel}
          weekDots={[...resolved.weekDots]}
          weekStartLabel={resolved.weekStartLabel}
          weekEndLabel={resolved.weekEndLabel}
          width={widgetInfo.width}
          height={widgetInfo.height}
        />
      );
    },
    widgetNotFound: () => {},
  });
}

async function pushCalendarToWidget(snapshot: DataSnapshot): Promise<void> {
  await requestWidgetUpdate({
    widgetName: CALENDAR_WIDGET_NAME,
    renderWidget: async (widgetInfo) => {
      const resolved = await resolveAndroidCalendarContent(new Date(), snapshot);
      return (
        <RecallyahCalendarWidget
          monthLabel={resolved.monthLabel}
          weekdayInitials={[...resolved.weekdayInitials]}
          cells={[...resolved.cells]}
          eventsToday={resolved.eventsToday}
          eventsTodayLabel={resolved.eventsTodayLabel}
          width={widgetInfo.width}
          height={widgetInfo.height}
        />
      );
    },
    widgetNotFound: () => {},
  });
}

async function pushTodayEventsToWidget(snapshot: DataSnapshot): Promise<void> {
  await requestWidgetUpdate({
    widgetName: TODAY_EVENTS_WIDGET_NAME,
    renderWidget: async (widgetInfo) => {
      const resolved = await resolveAndroidTodayEventsContent(new Date(), snapshot);
      return (
        <RecallyahTodayEventsWidget
          dateLabel={resolved.dateLabel}
          emptyCopy={resolved.emptyCopy}
          doneCount={resolved.doneCount}
          total={resolved.total}
          rows={[...resolved.rows]}
          width={widgetInfo.width}
          height={widgetInfo.height}
        />
      );
    },
    widgetNotFound: () => {},
  });
}

function pushAll(snapshot: DataSnapshot): void {
  pushToWidget(snapshot).catch(() => {});
  pushHabitMapToWidget(snapshot).catch(() => {});
  pushStreakToWidget(snapshot).catch(() => {});
  pushCalendarToWidget(snapshot).catch(() => {});
  pushTodayEventsToWidget(snapshot).catch(() => {});
}

/**
 * Empuja el estado de los 5 widgets a la extensión de Android cada vez que
 * cambia el snapshot (hábitos marcados, etc.) y al volver del segundo plano.
 * Mismo patrón que WidgetSync.tsx (iOS) y que AppDaySync: sin fetch propio,
 * lee la cache de SNAPSHOT_KEY.
 */
export function WidgetSync() {
  const { status } = useAuth();
  const authed = status === "authed";
  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot, enabled: authed });
  const lastPushedAt = useRef<number>(0);

  useEffect(() => {
    if (!authed || !data) return;
    pushAll(data);
    lastPushedAt.current = Date.now();
  }, [authed, data]);

  useEffect(() => {
    if (!authed) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !data) return;
      if (Date.now() - lastPushedAt.current < 60_000) return;
      pushAll(data);
      lastPushedAt.current = Date.now();
    });
    return () => sub.remove();
  }, [authed, data]);

  return null;
}
