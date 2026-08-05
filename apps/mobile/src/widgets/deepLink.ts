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

// Deep link fijo del widget de eventos (4×2): siempre abre el calendario, sin
// depender de un themeId como deepLinkFor (ese está atado al catálogo de
// temas gecko del widget de racha, no aplica acá).
export const EVENTS_WIDGET_DEEP_LINK = "recallyah:///calendario";
