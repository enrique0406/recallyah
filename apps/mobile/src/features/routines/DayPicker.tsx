import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Weekday } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { WEEKDAY_LABELS, WEEKDAY_ORDER } from "../../domain/dates";
import { brandFonts } from "../../theme/fonts";

// Selector multi-select L M M J V S D (espeja DayPicker del web / .day-cell).
export function DayPicker({
  value,
  onChange,
}: {
  value: Weekday[];
  onChange: (days: Weekday[]) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const toggle = (d: Weekday) =>
    onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);

  return (
    <View style={styles.row}>
      {WEEKDAY_ORDER.map((d) => {
        const on = value.includes(d);
        return (
          <Pressable
            key={d}
            style={[styles.cell, on && styles.cellOn]}
            onPress={() => toggle(d)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.label, on && styles.labelOn]}>{WEEKDAY_LABELS[d]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: "row", gap: 6 },
    cell: {
      flex: 1,
      aspectRatio: 1,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    cellOn: { backgroundColor: t.colors.accent },
    label: { fontSize: 14, fontFamily: brandFonts.h700, color: t.colors.textSoft },
    labelOn: { color: t.colors.onAccent },
  });
