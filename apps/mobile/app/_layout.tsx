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
import { GeckoLayer } from "../src/features/notifications/GeckoLayer";
import { RemindersSync } from "../src/features/reminders/RemindersSync";
import { queryClient } from "../src/lib/query";
import { useTheme } from "../src/theme/useTheme";
import { ThemeModeProvider } from "../src/theme/ThemeMode";
import { useBrandFonts } from "../src/theme/fonts";
import { BootSplash } from "../src/features/boot/BootSplash";
import { bootMark } from "../src/lib/boottrace";

// Puerta de arranque (portada del BootGate del web): muestra el BootSplash
// animado ENCIMA de la app hasta que (a) pasó un mínimo de marca (~1.1s) y
// (b) el AuthProvider resolvió la sesión. Ahí dispara el "bloom" de salida y,
// al terminar, desmonta el splash revelando la app. La app se monta detrás desde
// el inicio, así el redirect a /login o /home ocurre tapado por el splash.
function BootGate({ children, fontsLoaded }: { children: ReactNode; fontsLoaded: boolean }) {
  const { status } = useAuth();
  const [phase, setPhase] = useState<"splash" | "leaving" | "done">("splash");
  const [minDone, setMinDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      bootMark("mínimo de marca cumplido (600ms)");
      setMinDone(true);
    }, 600);
    return () => clearTimeout(t);
  }, []);

  // El splash se va SOLO cuando la fuente de marca ya cargó, además de resolver la
  // sesión y el mínimo de marca. Clave: las pantallas se montan detrás recién con
  // la fuente lista (ver RootLayout), así Bricolage nunca se mide con la fuente del
  // sistema (más angosta) → no clipa el último glifo.
  useEffect(() => {
    if (phase === "splash" && minDone && status !== "loading" && fontsLoaded) {
      bootMark(`todo listo → bloom de salida (status=${status}, fuentes=${fontsLoaded})`);
      setPhase("leaving");
    }
  }, [phase, minDone, status, fontsLoaded]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {phase !== "done" && (
        <BootSplash
          leaving={phase === "leaving"}
          fontsReady={fontsLoaded}
          onExited={() => {
            bootMark("splash desmontado → APP VISIBLE");
            setPhase("done");
          }}
        />
      )}
    </View>
  );
}

// Raíz de la app: el AuthProvider vive dentro del árbol de navegación (usa
// useRouter/useSegments) y protege las rutas. Sin headers nativos: cada pantalla
// arma su propio layout con el sistema visual de la web.
// Stack navegable + StatusBar, DENTRO del ThemeModeProvider para que el esquema
// (fondo de las pantallas y estilo de los íconos de estado) respete el override
// de tema del usuario, no solo el del SO.
function ThemedStack() {
  const t = useTheme();
  return (
    <>
      {/* Íconos de la barra de estado contrastando con el esquema activo. */}
      <StatusBar style={t.scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.colors.bg },
          animation: "fade",
        }}
      />
    </>
  );
}

export default function RootLayout() {
  // Carga las fuentes de marca al arrancar. GATEAMOS el montaje de las pantallas
  // con esto: si una pantalla se mide antes de que Bricolage cargue, RN cachea el
  // ancho de la fuente del sistema (más angosta) y al entrar Bricolage clipa el
  // último glifo (Semana→Seman). Montándolas recién con la fuente lista, cada
  // texto se mide una sola vez y con la fuente correcta.
  const [fontsLoaded, fontError] = useBrandFonts();
  // Si la fuente fallara (raro: van bundleadas), montamos igual con la del sistema
  // en vez de quedar trabados en el splash.
  const fontsReady = fontsLoaded || !!fontError;

  // expo-splash-screen mantiene el splash NATIVO bloqueando el primer draw hasta
  // que se lo oculta explícitamente. Lo ocultamos apenas monta el layout (ya está
  // el BootSplash JS por encima), para que el handoff nativo→JS sea sin cortes.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (fontsReady) bootMark("fuentes de marca listas");
  }, [fontsReady]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <ThemeModeProvider>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <CounterSheetProvider>
                <BootGate fontsLoaded={fontsReady}>
                  {/* Montamos las pantallas SOLO con la fuente lista (anti-clip). */}
                  {fontsReady ? <ThemedStack /> : null}
                  {/* Toasts del gecko: por encima de las pantallas, bajo el splash. */}
                  {fontsReady ? <GeckoLayer /> : null}
                  {/* Recordatorios de evento del SO (notificaciones locales). */}
                  {fontsReady ? <RemindersSync /> : null}
                </BootGate>
              </CounterSheetProvider>
            </AuthProvider>
          </QueryClientProvider>
        </KeyboardProvider>
      </ThemeModeProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
