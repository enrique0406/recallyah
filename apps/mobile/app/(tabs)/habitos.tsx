import { useMemo } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import DraggableFlatList, { ScaleDecorator } from "react-native-draggable-flatlist";
import { Button } from "../../src/components";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useHabits } from "../../src/features/habits/useHabits";
import { HabitRow } from "../../src/features/habits/HabitRow";
import { ProgressCard } from "../../src/features/habits/ProgressCard";
import { currentStreak } from "../../src/features/habits/streak";
import { useItemMutations } from "../../src/features/routines/mutations";
import { completionCountOf } from "../../src/domain/metrics";
import { timesPerDayOf } from "../../src/domain/lens";
import { todayKey } from "../../src/domain/dates";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";

// Tab Hábitos: lista real de hábitos (DESIGN-TOKENS §6). Datos vía snapshot del
// api-client; marcar/desmarcar con optimistic update. PetZone y card de progreso
// llegan en la Fase 2.
export default function HabitosScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { habits, completions, tags, isLoading, isError, refetch } = useHabits();
  const { reorderItems } = useItemMutations();
  const day = todayKey();

  const bottomPad = TAB_BAR_CLEARANCE + insets.bottom;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Hábitos</Text>
        <Text style={styles.subtitle}>Lo que importa es la constancia.</Text>
      </View>

      {isLoading ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <ActivityIndicator color={t.colors.accent} size="large" />
        </View>
      ) : isError ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <Text style={styles.stateLead}>No pudimos cargar tus hábitos.</Text>
          <Text style={styles.stateSub}>Revisá tu conexión y probá de nuevo.</Text>
          <View style={styles.retry}>
            <Button title="Reintentar" variant="ghost" onPress={refetch} />
          </View>
        </View>
      ) : (
        <DraggableFlatList
          data={habits}
          keyExtractor={(item) => item.id}
          onDragEnd={({ data }) => reorderItems(data.map((h) => h.id))}
          activationDistance={12}
          style={styles.flex}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={styles.progressWrap}>
              <ProgressCard habits={habits} completions={completions} />
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyMark}>🦎</Text>
              <Text style={styles.stateLead}>Todavía no seguís ningún hábito.</Text>
              <Text style={styles.stateSub}>
                Creá una rutina y activá “Seguir como hábito”.
              </Text>
            </View>
          }
          renderItem={({ item, drag, isActive }) => (
            <ScaleDecorator activeScale={1.03}>
              <HabitRow
                item={item}
                count={completionCountOf(item.id, day, completions)}
                target={timesPerDayOf(item)}
                streak={currentStreak(item, completions)}
                tags={tags}
                onLongPress={drag}
                dragging={isActive}
              />
            </ScaleDecorator>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    header: {
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.xl,
      paddingBottom: t.spacing.sm,
      gap: 2,
    },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: t.letterSpacing.tight,
    },
    subtitle: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
    list: { padding: t.spacing.lg, gap: t.spacing.sm },
    progressWrap: { marginBottom: t.spacing.xs },
    empty: { alignItems: "center", paddingVertical: 32, gap: t.spacing.xs },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.xxl,
      gap: t.spacing.xs,
    },
    emptyMark: { fontSize: 44, opacity: 0.5, marginBottom: t.spacing.sm },
    stateLead: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      textAlign: "center",
    },
    stateSub: { fontSize: t.fontSize.body, color: t.colors.textSoft, textAlign: "center" },
    retry: { marginTop: t.spacing.lg, alignSelf: "stretch" },
  });
