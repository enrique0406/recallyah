import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import type { HeatCell } from "../../domain/metrics";

interface Props {
  cells: HeatCell[];
  onToggle?: (day: string) => void;
}

// Heatmap grande estilo GitHub (§6.4): celdas coloreadas por intensidad (0..3).
// Los días fuera del target del hábito se atenúan; tap en una celda corrige ese
// día. Fluye en filas con flexWrap (30d ≈ 2 filas, 90d ≈ 5).
export function Heatmap({ cells, onToggle }: Props) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.grid}>
      {cells.map((c) => (
        <Pressable
          key={c.day}
          onPress={() => onToggle?.(c.day)}
          accessibilityRole="button"
          accessibilityLabel={
            c.target > 1
              ? `${c.day}, ${c.count} de ${c.target}`
              : `${c.day}, ${c.done ? "hecho" : "sin marcar"}`
          }
          style={[
            styles.cell,
            { backgroundColor: t.heat[c.level] },
            !c.isTarget && styles.offTarget,
          ]}
        />
      ))}
    </View>
  );
}

const CELL = 15;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: t.spacing.xs,
    },
    cell: {
      width: CELL,
      height: CELL,
      borderRadius: t.radius.sm - 4,
    },
    offTarget: {
      opacity: 0.4,
    },
  });
