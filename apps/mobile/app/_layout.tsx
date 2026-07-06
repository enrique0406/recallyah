import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "../src/auth/AuthContext";
import { CounterSheetProvider } from "../src/features/habits/counterSheet";
import { queryClient } from "../src/lib/query";
import { useTheme } from "../src/theme/useTheme";
import { useBrandFonts } from "../src/theme/fonts";
import { BootSplash } from "../src/features/boot/BootSplash";

// Puerta de arranque (portada del BootGate del web): muestra el BootSplash
// animado ENCIMA de la app hasta que (a) pasó un mínimo de marca (~1.1s) y
// (b) el AuthProvider resolvió la sesión. Ahí dispara el "bloom" de salida y,
// al terminar, desmonta el splash revelando la app. La app se monta detrás desde
// el inicio, así el redirect a /login o /home ocurre tapado por el splash.
function BootGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [phase, setPhase] = useState<"splash" | "leaving" | "done">("splash");
  const [minDone, setMinDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), 1100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase === "splash" && minDone && status !== "loading") setPhase("leaving");
  }, [phase, minDone, status]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {phase !== "done" && (
        <BootSplash leaving={phase === "leaving"} onExited={() => setPhase("done")} />
      )}
    </View>
  );
}

// Raíz de la app: el AuthProvider vive dentro del árbol de navegación (usa
// useRouter/useSegments) y protege las rutas. Sin headers nativos: cada pantalla
// arma su propio layout con el sistema visual de la web.
export default function RootLayout() {
  const t = useTheme();
  // Carga las fuentes de marca ya al arrancar: las usa el BootSplash (palabra) y
  // el login. Bundleadas → casi instantáneo; no gateamos el arranque con esto.
  useBrandFonts();

  // expo-splash-screen mantiene el splash NATIVO bloqueando el primer draw hasta
  // que se lo oculta explícitamente. Lo ocultamos apenas monta el layout (ya está
  // el BootSplash JS por encima), para que el handoff nativo→JS sea sin cortes.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <CounterSheetProvider>
              <BootGate>
                {/* Íconos de la barra de estado contrastando con el esquema activo. */}
                <StatusBar style={t.scheme === "dark" ? "light" : "dark"} />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: t.colors.bg },
                    animation: "fade",
                  }}
                />
              </BootGate>
            </CounterSheetProvider>
          </AuthProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
