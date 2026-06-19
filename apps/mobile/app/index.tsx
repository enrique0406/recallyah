import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { habitSchema, type Habit } from "@recallyah/schemas";
import { api } from "../src/lib/api";

// Prueba de resolución del paquete del workspace desde la app mobile:
// si esto compila y corre, el cableado @recallyah/schemas funciona.
const demoHabit: Habit = habitSchema.parse({
  id: "00000000-0000-4000-8000-000000000000",
  name: "Meditar",
  tags: ["bienestar"],
  streak: 3,
});

export default function HomeScreen() {
  // Smoke test del api-client: hidrata el token guardado en SecureStore.
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  useEffect(() => {
    api
      .restoreSession()
      .then(() => setHasSession(api.hasToken()))
      .catch(() => setHasSession(false));
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recallyah 🦎</Text>
      <Text style={styles.subtitle}>
        Hábito de prueba: {demoHabit.name} · racha {demoHabit.streak}
      </Text>
      <Text style={styles.subtitle}>
        Sesión:{" "}
        {hasSession === null
          ? "comprobando…"
          : hasSession
            ? "token guardado"
            : "sin sesión"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 24,
  },
  title: { fontSize: 24, fontWeight: "600" },
  subtitle: { opacity: 0.7 },
});
