import { useMemo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTheme, type Theme } from "../src/theme/useTheme";

// Splash transitorio. El AuthProvider (useProtectedRoute) resuelve la sesión y
// reemplaza esta ruta por `/home` (con sesión) o `/login` (sin ella); mientras
// tanto se ve este indicador.
export default function IndexScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.container}>
      <ActivityIndicator color={t.colors.accent} size="large" />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.bg,
    },
  });
