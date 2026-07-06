import { useMemo, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme, type Theme } from "../../theme/useTheme";

interface Props {
  value: ReactNode;
  label: string;
  suffix?: string;
}

// Caja de estadística (valor grande + etiqueta), portada del StatBox del web.
// Va en un grid de 3 en el detalle del hábito.
export function StatBox({ value, label, suffix }: Props) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.box}>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </Text>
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
    value: {
      fontSize: t.fontSize.stat,
      fontWeight: t.fontWeight.heavy,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    suffix: { fontSize: t.fontSize.body },
    label: {
      fontSize: t.fontSize.meta,
      fontWeight: t.fontWeight.semibold,
      color: t.colors.textSoft,
      textAlign: "center",
    },
  });
