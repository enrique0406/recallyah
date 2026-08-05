import type { WidgetTaskHandlerProps } from "react-native-android-widget";
// Import CON el sufijo ".android": sin él, `tsc` (que a diferencia de Metro no
// hace resolución por plataforma) puede resolver a la versión SwiftUI de
// RecallyahStatusWidget.tsx en vez de esta, con una forma de props totalmente
// distinta.
import { RecallyahStatusWidget } from "../../widgets/RecallyahStatusWidget.android";
import { RecallyahEventsWidget } from "../../widgets/RecallyahEventsWidget.android";
import { resolveAndroidWidgetContent, resolveAndroidEventsContent } from "./androidWidgetContent";

const STATUS_WIDGET_NAME = "RecallyahStatus";
const EVENTS_WIDGET_NAME = "RecallyahEvents";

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
 * simplemente vuelve a resolver el estado contra `new Date()` — así que ni
 * siquiera hace falta la entrada extra de "las 22:00" que sí necesita
 * WidgetSync.tsx (iOS): el próximo tick periódico ya va a ver la hora real.
 */
export async function androidWidgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const { widgetName } = props.widgetInfo;
  if (widgetName !== STATUS_WIDGET_NAME && widgetName !== EVENTS_WIDGET_NAME) return;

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
      } else {
        const { copy, timeLabel, doneCount, total } = await resolveAndroidEventsContent(new Date());
        props.renderWidget(
          <RecallyahEventsWidget
            copy={copy}
            timeLabel={timeLabel}
            doneCount={doneCount}
            total={total}
            width={props.widgetInfo.width}
            height={props.widgetInfo.height}
          />,
        );
      }
      break;
    }

    // El toque en sí ya lo resuelve OPEN_URI nativamente (ver deepLink.ts +
    // clickAction en RecallyahStatusWidget.android.tsx / RecallyahEventsWidget.
    // android.tsx) sin pasar por acá.
    case "WIDGET_CLICK":
      break;

    // Nada que limpiar: el contador de estados negativos (widget de racha)
    // vive por dispositivo, no por instancia de widget; el de eventos no
    // tiene ningún estado persistido.
    case "WIDGET_DELETED":
      break;

    default:
      break;
  }
}
