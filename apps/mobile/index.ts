// Entry point custom (antes era directamente "expo-router/entry" en
// package.json#main). Hace falta este archivo intermedio para registrar el
// task handler del widget de Android ANTES de que monte la app — es HeadlessJS
// puro (AppRegistry.registerHeadlessTask), así que no rompe nada en iOS, pero
// tiene que registrarse en el entry point porque el sistema puede invocar el
// handler sin que la app esté abierta.
//
// Receta oficial de react-native-android-widget para Expo + Expo Router:
// https://saleksovski.github.io/react-native-android-widget/docs/tutorial/register-task-handler
import "expo-router/entry";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { androidWidgetTaskHandler } from "./src/widgets/androidWidgetTaskHandler";
import { WIDGETS_ENABLED } from "./src/widgets/enabled";

// Widgets desactivados (ver src/widgets/enabled.ts + WIDGETS-HANDOFF.md) —
// sin registrar el task handler. El plugin de react-native-android-widget
// también está sacado de app.json, así que no hay ningún AppWidgetProvider
// que dispare este handler de todos modos; el guard es solo para no dejar
// código activo corriendo de un feature apagado.
if (WIDGETS_ENABLED) {
  registerWidgetTaskHandler(androidWidgetTaskHandler);
}
