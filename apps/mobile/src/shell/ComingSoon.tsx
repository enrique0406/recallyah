import { useMemo, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";
import { TAB_BAR_CLEARANCE } from "./AppTabBar";

// Placeholder de pantalla mientras se construye su fase. Header con el estilo del
// sistema (título + subtítulo) + una nota centrada. `children` para acciones
// extra (p. ej. cerrar sesión en Ajustes).
export function ComingSoon({
  title,
  subtitle,
  phase,
  children,
}: {
  title: string;
  subtitle: string;
  phase: string;
  children?: ReactNode;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <View style={[styles.center, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}>
        <Text style={styles.mark}>🚧</Text>
        <Text style={styles.note}>{tr("dialog.enConstruccion", { phase })}</Text>
        {children}
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.xl,
      paddingBottom: t.spacing.sm,
      gap: 2,
    },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    subtitle: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: t.spacing.md,
      padding: t.spacing.xxl,
    },
    mark: { fontSize: 40, opacity: 0.5 },
    note: { fontSize: t.fontSize.body, color: t.colors.textFaint, fontFamily: brandFonts.body600 },
  });
