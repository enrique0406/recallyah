import { ActivityIndicator, StyleSheet, View } from "react-native";
import { colors } from "../src/theme/tokens";

// Splash transitorio. El AuthProvider (useProtectedRoute) resuelve la sesión y
// reemplaza esta ruta por `/home` (con sesión) o `/login` (sin ella); mientras
// tanto se ve este indicador.
export default function IndexScreen() {
  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
});
