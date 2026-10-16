import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react-native";
import { useTheme } from "../src/theme/useTheme";
import { brandFonts } from "../src/theme/fonts";
import { ProgressDetail } from "../src/features/habits/Progress90";

// Progreso de Hábitos en pantalla completa (Oscar, 16 oct): se abre al tocar la
// tarjeta de Progreso. Todos los hábitos, cada uno con los cuadritos del mes.
export default function ProgresoScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg }} edges={["top"]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ChevronLeft size={26} color={t.colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: t.colors.text }]}>{tr("general.habitos.detallesTitulo")}</Text>
        <View style={{ width: 26 }} />
      </View>
      <ProgressDetail />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 8 },
  title: { fontFamily: brandFonts.h800, fontSize: 20 },
});
