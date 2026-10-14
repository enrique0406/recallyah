import { useMemo, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";

interface Props {
  value: ReactNode;
  label: string;
  suffix?: ReactNode;
}

// Caja de estadística (valor grande + etiqueta), portada del StatBox del web.
// Va en un grid de 3 en el detalle del hábito.
export function StatBox({ value, label, suffix }: Props) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.box}>
      <View style={styles.valueRow}>
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {suffix ? <View style={styles.suffix}>{suffix}</View> : null}
      </View>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      flex: 1,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingVertical: t.spacing.md,
      paddingHorizontal: t.spacing.sm,
      alignItems: "center",
      gap: t.spacing.xxs,
      ...t.shadow.card,
    },
    valueRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      minHeight: t.fontSize.stat,
    },
    value: {
      fontSize: t.fontSize.stat,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    suffix: { alignItems: "center", justifyContent: "center" },
    label: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
      textAlign: "center",
    },
  });
