import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Trophy } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";

export default function LigasScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{tr("tabs.tabbar.ligas")}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.iconWrap}>
          <Trophy size={36} color={t.colors.accent} strokeWidth={2.2} />
        </View>
        <Text style={styles.lead}>{tr("tabs.ligas.proximamente")}</Text>
        <Text style={styles.sub}>{tr("tabs.ligas.subtitulo")}</Text>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg, paddingBottom: TAB_BAR_CLEARANCE },
    header: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.sm, paddingBottom: t.spacing.md },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: -0.4,
    },
    body: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: t.spacing.xxl,
      paddingBottom: 48,
      gap: t.spacing.sm,
    },
    iconWrap: {
      width: 72,
      height: 72,
      borderRadius: 24,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.sm,
    },
    lead: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      textAlign: "center",
    },
    sub: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
    },
  });
