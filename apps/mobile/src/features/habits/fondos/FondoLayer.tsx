import { StyleSheet, View, useWindowDimensions } from "react-native";
import { WebView } from "react-native-webview";
import { FONDO_H, FONDO_W, type Fondo } from "./index";

// Capa del fondo (detrás de todo). Ancho completo, anclado arriba, alto según la
// proporción del diseño; debajo, el color plano del suelo. No recibe toques.
export function FondoLayer({ fondo }: { fondo: Fondo }) {
  const { width } = useWindowDimensions();
  if (!fondo.html) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: fondo.floor }]} pointerEvents="none">
      <WebView
        source={{ html: fondo.html }}
        style={{ width, height: (width * FONDO_H) / FONDO_W, backgroundColor: fondo.floor }}
        scrollEnabled={false}
        originWhitelist={["*"]}
        javaScriptEnabled={false}
        androidLayerType="hardware"
      />
    </View>
  );
}

/** Alto en pantalla del dibujo (para ubicar los pies del gecko en la plataforma). */
export function fondoHeight(width: number): number {
  return (width * FONDO_H) / FONDO_W;
}
