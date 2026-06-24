import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fontSize, fontWeight, radius, spacing } from "../theme/tokens";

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

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.md,
  },
  tab: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  tabActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  tabIdle: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  label: {
    fontSize: fontSize.tab,
    fontWeight: fontWeight.semibold,
  },
  labelActive: {
    color: colors.onAccent,
  },
  labelIdle: {
    color: colors.textSoft,
  },
});
