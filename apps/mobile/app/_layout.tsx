import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/auth/AuthContext";
import { colors } from "../src/theme/tokens";

// Raíz de la app: el AuthProvider vive dentro del árbol de navegación (usa
// useRouter/useSegments) y protege las rutas. Sin headers nativos: cada pantalla
// arma su propio layout con el sistema visual de la web.
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: "fade",
          }}
        />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
