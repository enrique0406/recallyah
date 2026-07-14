import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../src/theme/useTheme";
import { LegalDoc } from "../../src/features/legal/LegalDoc";

// Política de privacidad, DENTRO de la app (se llega desde Ajustes → Legal).
//
// Las hojas (consentimiento de IA, Pro) no usan esta ruta: son un Modal de RN y la
// pantalla quedaría debajo. Ahí el mismo documento se muestra embebido en la hoja,
// así el flujo sigue esperando al usuario cuando vuelve de leer.
export default function PrivacidadScreen() {
  const t = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.colors.bg }]} edges={["top", "bottom"]}>
      <LegalDoc doc="privacidad" onBack={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
