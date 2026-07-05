import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { itemSchema, type Item } from "@recallyah/schemas";
import { Button } from "../src/components";
import { useAuth } from "../src/auth/AuthContext";
import { api } from "../src/lib/api";
import { useTheme, type Theme } from "../src/theme/useTheme";

// Prueba de resolución del paquete del workspace desde la app mobile:
// si esto compila y corre, el cableado @recallyah/schemas (dominio real) funciona.
const demoItem: Item = itemSchema.parse({
  id: "00000000-0000-4000-8000-000000000000",
  text: "Meditar",
  isHabit: true,
  order: 0,
  archived: false,
  createdAt: "2026-06-18T00:00:00.000Z",
  tags: ["bienestar"],
});

// Home autenticado (destino del redirect tras login). Por ahora es el smoke-test
// del scaffold + el saludo al usuario de la sesión; las pantallas reales vienen
// en los próximos pasos.
export default function HomeScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { user, signOut } = useAuth();
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  useEffect(() => {
    api
      .restoreSession()
      .then(() => setHasSession(api.hasToken()))
      .catch(() => setHasSession(false));
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Recallyah 🦎</Text>
      <Text style={styles.subtitle}>
        Hola{user?.name ? `, ${user.name}` : ""} 👋
      </Text>
      <Text style={styles.subtitle}>
        Ítem de prueba: {demoItem.text} ·{" "}
        {demoItem.isHabit ? "hábito" : "rutina"}
      </Text>
      <Text style={styles.subtitle}>
        Sesión:{" "}
        {hasSession === null
          ? "comprobando…"
          : hasSession
            ? "token guardado"
            : "sin sesión"}
      </Text>
      <View style={styles.actions}>
        <Button title="Cerrar sesión" variant="ghost" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: t.spacing.sm,
      padding: t.spacing.xl,
      backgroundColor: t.colors.bg,
    },
    title: {
      fontSize: t.fontSize.title,
      fontWeight: t.fontWeight.bold,
      color: t.colors.text,
    },
    subtitle: { color: t.colors.textSoft },
    actions: { marginTop: t.spacing.xl, alignSelf: "stretch" },
  });
