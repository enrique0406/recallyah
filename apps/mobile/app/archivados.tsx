import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { brandFonts } from "../src/theme/fonts";
import { ArchivedItems } from "../src/features/config/ArchivedItems";
import { TAB_BAR_CLEARANCE } from "../src/shell/AppTabBar";

// Pantalla propia de "Eventos archivados" (se entra desde Ajustes). Vive fuera de
// las tabs, como el detalle de hábito o de nota: la lista puede ser larga (hoy
// hay cuentas con decenas) y embutirla en Ajustes lo volvía un scroll infinito.
export default function ArchivadosScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ArrowLeft size={22} color={t.colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{tr("tabs.archivados.titulo")}</Text>
          <Text style={styles.sub}>{tr("tabs.archivados.subtitulo")}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <ArchivedItems />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: t.spacing.lg,
      paddingTop: 6,
      paddingBottom: 14,
    },
    title: { fontSize: 24, fontFamily: brandFonts.h800, color: t.colors.text },
    sub: {
      fontSize: 13,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 2,
    },
    body: { paddingHorizontal: t.spacing.lg },
  });
