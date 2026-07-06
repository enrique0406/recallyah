import { useMemo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";

interface CheckboxProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}

// Casilla cuadrada con check, espejo de .auth-terms__checkbox de la web.
// El children es la etiqueta (puede llevar enlaces a términos/privacidad).
export function Checkbox({ checked, onChange, children }: CheckboxProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Pressable
      style={styles.row}
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      hitSlop={6}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked ? <Text style={styles.tick}>✓</Text> : null}
      </View>
      <View style={styles.label}>{children}</View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: t.spacing.md,
    },
    box: {
      width: 22,
      height: 22,
      borderRadius: t.radius.sm,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    boxOn: {
      backgroundColor: t.colors.accent,
      borderColor: t.colors.accent,
    },
    tick: {
      color: t.colors.onAccent,
      fontSize: 14,
      fontFamily: brandFonts.h700,
      lineHeight: 16,
    },
    label: {
      flex: 1,
    },
  });
