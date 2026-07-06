import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../src/auth/AuthContext";
import { queryClient } from "../src/lib/query";
import { useTheme } from "../src/theme/useTheme";

// Raíz de la app: el AuthProvider vive dentro del árbol de navegación (usa
// useRouter/useSegments) y protege las rutas. Sin headers nativos: cada pantalla
// arma su propio layout con el sistema visual de la web.
export default function RootLayout() {
  const t = useTheme();
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            {/* Íconos de la barra de estado contrastando con el esquema activo. */}
            <StatusBar style={t.scheme === "dark" ? "light" : "dark"} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: t.colors.bg },
                animation: "fade",
              }}
            />
          </AuthProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
