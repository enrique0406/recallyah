import { StyleSheet, Text, View } from "react-native";
import { colors, fontSize, fontWeight, spacing } from "../theme/tokens";

// Marca de la app (espejo de .auth-brand): logo + nombre. Usamos el gecko como
// glifo para no depender de un asset todavía; se puede cambiar por <Image/>.
export function Brand() {
  return (
    <View style={styles.row}>
      <Text style={styles.mark}>🦎</Text>
      <Text style={styles.name}>Recallyah</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  mark: {
    fontSize: 28,
  },
  name: {
    fontSize: fontSize.brand,
    fontWeight: fontWeight.heavy,
    letterSpacing: -0.2,
    color: colors.text,
  },
});
