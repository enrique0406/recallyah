// A qué pantalla abre el widget al tocarlo, según el tema resuelto. Compartido
// entre el widget de iOS (SwiftUI, widgetURL) y el de Android (FlexWidget,
// clickAction="OPEN_URI") para que no queden dos copias divergiendo.
//
// gko_reflexion (resumen semanal) abre el calendario; todo lo demás abre la
// pantalla de hoy. El esquema real de la app es `recallyah://`, no
// `recalia://` como dice WIDGETS.md (placeholder del doc).
export function deepLinkFor(themeId: string): string {
  return themeId === "gko_reflexion" ? "recallyah:///calendario" : "recallyah:///";
}

// Deep links fijos de los widgets 4×2 (uno por widget, no dependen de un
// themeId como deepLinkFor — ese está atado al catálogo de skins de
// RecallyahStatus, no aplica acá).
export const CALENDAR_WIDGET_DEEP_LINK = "recallyah:///calendario";
// "Eventos de hoy" también abre el calendario: es la misma pantalla donde el
// usuario ve y edita esos mismos eventos de fecha fija.
export const TODAY_EVENTS_WIDGET_DEEP_LINK = "recallyah:///calendario";
// "Racha" abre home (mismo destino por defecto que RecallyahStatus): la racha
// de conexión se ve en la pet zone de la pantalla de hoy, no tiene pantalla
// propia.
export const STREAK_WIDGET_DEEP_LINK = "recallyah:///";

// "Mapa del hábito" abre el detalle DEL hábito que está mostrando (app/habito/
// [id].tsx) — a diferencia de los otros tres, este depende del contenido
// resuelto (qué hábito ganó resolveHabitMapWidget), no es un string fijo.
export function habitMapDeepLink(itemId: string): string {
  return `recallyah:///habito/${itemId}`;
}
