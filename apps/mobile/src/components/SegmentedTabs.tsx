import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (key: T) => void;
}

// Conmutador de dos columnas (espejo de .auth-switch): el segmento activo toma
// el relleno de acento; los inactivos quedan con borde fino sobre superficie.
export function SegmentedTabs<T extends string>({
  value,
  options,
  onChange,
}: SegmentedTabsProps<T>) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.tab, active ? styles.tabActive : styles.tabIdle]}
            onPress={() => onChange(opt.key)}
          >
            <Text style={[styles.label, active ? styles.labelActive : styles.labelIdle]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      gap: t.spacing.md,
    },
    tab: {
      flex: 1,
      height: 44,
      borderRadius: t.radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },
    tabActive: {
      backgroundColor: t.colors.accent,
      borderColor: t.colors.accent,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    tabIdle: {
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    label: {
      fontSize: t.fontSize.bodyLg,
      fontFamily: brandFonts.h700,
    },
    labelActive: {
      color: t.colors.onAccent,
    },
    labelIdle: {
      color: t.colors.textSoft,
    },
  });
