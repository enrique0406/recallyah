import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";

// Marca de la app (espejo de .auth-brand): logo + nombre. Usamos el gecko como
// glifo para no depender de un asset todavía; se puede cambiar por <Image/>.
export function Brand() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.row}>
      <Text style={styles.mark}>🦎</Text>
      <Text style={styles.name}>Recallyah</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.sm,
    },
    mark: {
      fontSize: 28,
    },
    name: {
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
      letterSpacing: -0.2,
      color: t.colors.text,
      paddingHorizontal: 4,
    },
  });
