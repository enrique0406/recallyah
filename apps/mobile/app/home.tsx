import { useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../src/components";
import { useAuth } from "../src/auth/AuthContext";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { useHabits } from "../src/features/habits/useHabits";
import { HabitRow } from "../src/features/habits/HabitRow";
import { currentStreak } from "../src/features/habits/streak";

// Home autenticado: lista real de hábitos (DESIGN-TOKENS §6). Datos vía snapshot
// del api-client; marcar/desmarcar con optimistic update. PetZone y card de
// progreso quedan para un pase posterior.
export default function HomeScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { signOut } = useAuth();
  const { habits, completions, tags, doneToday, isLoading, isError, refetch, toggle } =
    useHabits();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Hábitos</Text>
          <Text style={styles.subtitle}>Lo que importa es la constancia.</Text>
        </View>
        <Pressable
          onPress={signOut}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
          style={styles.signOut}
        >
          <Text style={styles.signOutText}>Salir</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={t.colors.accent} size="large" />
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <Text style={styles.stateLead}>No pudimos cargar tus hábitos.</Text>
          <Text style={styles.stateSub}>Revisá tu conexión y probá de nuevo.</Text>
          <View style={styles.retry}>
            <Button title="Reintentar" variant="ghost" onPress={refetch} />
          </View>
        </View>
      ) : habits.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyMark}>🦎</Text>
          <Text style={styles.stateLead}>Todavía no seguís ningún hábito.</Text>
          <Text style={styles.stateSub}>
            Creá una rutina y activá “Seguir como hábito”.
          </Text>
        </View>
      ) : (
        <FlatList
          data={habits}
          keyExtractor={(item) => item.id}
          style={styles.flex}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <HabitRow
              item={item}
              done={doneToday.has(item.id)}
              streak={currentStreak(item, completions)}
              tags={tags}
              onToggle={() => toggle(item.id)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: t.colors.bg,
    },
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.xl,
      paddingBottom: t.spacing.sm,
    },
    headerText: {
      flex: 1,
      gap: 2,
    },
    title: {
      fontSize: t.fontSize.title,
      fontWeight: t.fontWeight.heavy,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    subtitle: {
      fontSize: t.fontSize.body,
      color: t.colors.textSoft,
    },
    signOut: {
      paddingVertical: 6,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
    },
    signOutText: {
      fontSize: t.fontSize.meta,
      fontWeight: t.fontWeight.bold,
      color: t.colors.textSoft,
    },
    list: {
      padding: t.spacing.lg,
      gap: t.spacing.sm,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.xxl,
      gap: t.spacing.xs,
    },
    emptyMark: {
      fontSize: 44,
      opacity: 0.5,
      marginBottom: t.spacing.sm,
    },
    stateLead: {
      fontSize: t.fontSize.button,
      fontWeight: t.fontWeight.bold,
      color: t.colors.text,
      textAlign: "center",
    },
    stateSub: {
      fontSize: t.fontSize.body,
      color: t.colors.textSoft,
      textAlign: "center",
    },
    retry: {
      marginTop: t.spacing.lg,
      alignSelf: "stretch",
    },
  });
