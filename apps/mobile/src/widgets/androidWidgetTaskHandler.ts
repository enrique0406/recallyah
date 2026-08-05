import type { WidgetTaskHandlerProps } from "react-native-android-widget";

// Stub sin operación para plataformas que NO son Android (Metro resuelve
// `androidWidgetTaskHandler.android.tsx` en su lugar cuando el build es
// Android). Existe para que `index.ts` — el entry point compartido por
// expo-router — pueda importar y registrar el handler sin un `if` de
// plataforma: `registerWidgetTaskHandler` es JS puro (AppRegistry.
// registerHeadlessTask) y no rompe en iOS, pero este archivo genérico no
// puede importar `widgets/RecallyahStatusWidget` porque en un bundle de iOS
// esa ruta resolvería a la versión SwiftUI (forma de props totalmente
// distinta) — de ahí el split en dos archivos en vez de un solo `.ts`.
export async function androidWidgetTaskHandler(_props: WidgetTaskHandlerProps): Promise<void> {}
