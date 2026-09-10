import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { brandFonts } from "../../theme/fonts";
import { useTheme, type Theme } from "../../theme/useTheme";
import { CICLO_DIAS, type CicloDias } from "./progress";

export function NextHorizonCard({
  onPick,
  picking,
}: {
  onPick: (days: CicloDias) => void;
  picking: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { t: tr } = useTranslation();

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={tr("onboarding.progresoMeta.proxima.titulo")}
      style={styles.card}
    >
      <Text style={styles.title}>{tr("onboarding.progresoMeta.proxima.titulo")}</Text>
      <View style={styles.list}>
        {CICLO_DIAS.map((days) => (
          <Pressable
            key={days}
            style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
            onPress={() => onPick(days)}
            disabled={picking}
            accessibilityRole="button"
            accessibilityLabel={tr(`onboarding.progresoMeta.proxima.opciones.${days}`)}
          >
            <Text style={styles.optionText}>{tr(`onboarding.progresoMeta.proxima.opciones.${days}`)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      gap: t.spacing.md,
      ...t.shadow.card,
    },
    title: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      lineHeight: 20,
      color: t.colors.text,
    },
    list: { gap: t.spacing.sm },
    option: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 12,
      paddingHorizontal: t.spacing.lg,
    },
    optionPressed: { backgroundColor: t.colors.accentSoft },
    optionText: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.body600,
      color: t.colors.text,
    },
  });
