import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { requestWidgetUpdate } from "react-native-android-widget";
import type { DataSnapshot } from "@recallyah/schemas";

import { useAuth } from "../auth/AuthContext";
import { SNAPSHOT_KEY, fetchSnapshot } from "../features/habits/api";
import { resolveAndroidWidgetContent, resolveAndroidEventsContent } from "./androidWidgetContent";
// Import CON el sufijo ".android": ver la misma nota en
// androidWidgetTaskHandler.android.tsx — `tsc` no hace resolución por
// plataforma como Metro, así que sin el sufijo puede tomar la versión SwiftUI.
import { RecallyahStatusWidget } from "../../widgets/RecallyahStatusWidget.android";
import { RecallyahEventsWidget } from "../../widgets/RecallyahEventsWidget.android";

const STATUS_WIDGET_NAME = "RecallyahStatus";
const EVENTS_WIDGET_NAME = "RecallyahEvents";

// Metro resuelve este archivo (.android.tsx) en vez de WidgetSync.tsx (iOS) al
// importar "../widgets/WidgetSync" desde app/_layout.tsx — mismo nombre
// exportado (`WidgetSync`), dos implementaciones. A diferencia de iOS, acá no
// hace falta copiar sprites a ningún storage compartido: `ImageWidget` acepta
// el `require()` de SPRITE_ASSETS directo (ver RecallyahStatusWidget.
// android.tsx), y tampoco hace falta programar una entrada extra para las
// 22:00 — el `updatePeriodMillis` del app.json ya hace que el task handler
// nativo vuelva a resolver el estado contra la hora real cada ≥30 min.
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

// Widget 4×2 "próximo evento" — mismo patrón que pushToWidget de arriba, sin
// throttle (no aplica: no hay estados negativos que limitar acá).
async function pushEventsToWidget(snapshot: DataSnapshot): Promise<void> {
  await requestWidgetUpdate({
    widgetName: EVENTS_WIDGET_NAME,
    renderWidget: async (widgetInfo) => {
      const { copy, timeLabel, doneCount, total } = await resolveAndroidEventsContent(new Date(), snapshot);
      return (
        <RecallyahEventsWidget
          copy={copy}
          timeLabel={timeLabel}
          doneCount={doneCount}
          total={total}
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

/**
 * Empuja el estado del widget de racha a la extensión de Android cada vez que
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
    pushToWidget(data).catch(() => {
      // Sin widget agregado todavía, o sin módulo nativo (dev client viejo):
      // el próximo cambio de snapshot o foreground lo reintenta.
    });
    pushEventsToWidget(data).catch(() => {});
    lastPushedAt.current = Date.now();
  }, [authed, data]);

  useEffect(() => {
    if (!authed) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !data) return;
      if (Date.now() - lastPushedAt.current < 60_000) return;
      pushToWidget(data).catch(() => {});
      pushEventsToWidget(data).catch(() => {});
      lastPushedAt.current = Date.now();
    });
    return () => sub.remove();
  }, [authed, data]);

  return null;
}
