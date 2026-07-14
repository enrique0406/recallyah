import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../src/theme/useTheme";
import { LegalDoc } from "../../src/features/legal/LegalDoc";

// Términos y condiciones, DENTRO de la app (Ajustes → Legal).
export default function TerminosScreen() {
  const t = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.colors.bg }]} edges={["top", "bottom"]}>
      <LegalDoc doc="terminos" onBack={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
