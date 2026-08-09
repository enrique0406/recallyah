import type { WidgetTaskHandlerProps } from "react-native-android-widget";
// Import CON el sufijo ".android": sin él, `tsc` (que a diferencia de Metro no
// hace resolución por plataforma) puede resolver a la versión SwiftUI de
// RecallyahStatusWidget.tsx en vez de esta, con una forma de props totalmente
// distinta.
import { RecallyahStatusWidget } from "../../widgets/RecallyahStatusWidget.android";
import { RecallyahHabitMapWidget } from "../../widgets/RecallyahHabitMapWidget.android";
import { RecallyahStreakWidget } from "../../widgets/RecallyahStreakWidget.android";
import { RecallyahCalendarWidget } from "../../widgets/RecallyahCalendarWidget.android";
import { RecallyahTodayEventsWidget } from "../../widgets/RecallyahTodayEventsWidget.android";
import {
  resolveAndroidWidgetContent,
  resolveAndroidHabitMapContent,
  resolveAndroidStreakContent,
  resolveAndroidCalendarContent,
  resolveAndroidTodayEventsContent,
} from "./androidWidgetContent";

const STATUS_WIDGET_NAME = "RecallyahStatus";
const HABIT_MAP_WIDGET_NAME = "RecallyahHabitMap";
const STREAK_WIDGET_NAME = "RecallyahStreak";
const CALENDAR_WIDGET_NAME = "RecallyahCalendar";
const TODAY_EVENTS_WIDGET_NAME = "RecallyahTodayEvents";

/**
 * Handler nativo del widget de Android — corre en un proceso HEADLESS (sin
 * `AuthProvider`/react-query montados), disparado por el sistema cuando:
 *  - se agrega el widget a la pantalla de inicio (WIDGET_ADDED)
 *  - toca el tick de `updatePeriodMillis` del app.json (WIDGET_UPDATE, cada
 *    ≥30 min — ver docs de react-native-android-widget)
 *  - el usuario cambia el tamaño del widget (WIDGET_RESIZED; hoy no es
 *    redimensionable, pero el sistema puede igual disparar el evento)
 *
 * A diferencia de iOS (`updateTimeline` programa entradas futuras porque el
 * widget no puede volver a llamar a JS por su cuenta), acá cada tick
 * simplemente vuelve a resolver el estado contra `new Date()` — así que
 * ninguno de los 5 widgets necesita la entrada extra de "próximo corte" que
 * sí usa WidgetSync.tsx (iOS) para el de racha (22:00) y el de eventos (por
 * evento): el próximo tick periódico ya va a ver la hora real.
 */
export async function androidWidgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const { widgetName } = props.widgetInfo;

  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED": {
      if (widgetName === STATUS_WIDGET_NAME) {
        const { themeId, copy } = await resolveAndroidWidgetContent(new Date());
        props.renderWidget(
          <RecallyahStatusWidget
            themeId={themeId}
            copy={copy}
            width={props.widgetInfo.width}
            height={props.widgetInfo.height}
          />,
        );
      } else if (widgetName === HABIT_MAP_WIDGET_NAME) {
        // resolveAndroidHabitMapContent ya trae la paleta real de la app y el
        // deepLink mezclados adentro (ver androidWidgetContent.ts).
        const resolved = await resolveAndroidHabitMapContent(new Date());
        props.renderWidget(
          <RecallyahHabitMapWidget {...resolved} width={props.widgetInfo.width} height={props.widgetInfo.height} />,
        );
      } else if (widgetName === STREAK_WIDGET_NAME) {
        // resolveAndroidStreakContent ya trae la paleta real de la app y el
        // deepLink mezclados adentro (ver androidWidgetContent.ts).
        const resolved = await resolveAndroidStreakContent(new Date());
        props.renderWidget(
          <RecallyahStreakWidget {...resolved} width={props.widgetInfo.width} height={props.widgetInfo.height} />,
        );
      } else if (widgetName === CALENDAR_WIDGET_NAME) {
        const resolved = await resolveAndroidCalendarContent(new Date());
        props.renderWidget(
          <RecallyahCalendarWidget {...resolved} width={props.widgetInfo.width} height={props.widgetInfo.height} />,
        );
      } else if (widgetName === TODAY_EVENTS_WIDGET_NAME) {
        const resolved = await resolveAndroidTodayEventsContent(new Date());
        props.renderWidget(
          <RecallyahTodayEventsWidget {...resolved} width={props.widgetInfo.width} height={props.widgetInfo.height} />,
        );
      }
      break;
    }

    // El toque en sí ya lo resuelve OPEN_URI nativamente (ver deepLink.ts +
    // clickAction en cada *.android.tsx) sin pasar por acá.
    case "WIDGET_CLICK":
      break;

    // Nada que limpiar: el contador de estados negativos (widget de racha DE
    // SKINS, RecallyahStatus) vive por dispositivo, no por instancia de
    // widget; ninguno de los 4 widgets nuevos tiene estado persistido propio.
    case "WIDGET_DELETED":
      break;

    default:
      break;
  }
}
