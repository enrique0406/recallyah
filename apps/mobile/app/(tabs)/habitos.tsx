import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import type { Item } from "@recallyah/schemas";
import { ItemOptionsSheet } from "../../src/features/routines/ItemOptionsSheet";
import { Button } from "../../src/components";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useHabits } from "../../src/features/habits/useHabits";
import { HabitRow } from "../../src/features/habits/HabitRow";
import { PetZone } from "../../src/features/habits/PetZone";
import { ProgressCard } from "../../src/features/habits/ProgressCard";
import { currentStreakFrom } from "../../src/features/habits/streak";
import { countOf } from "../../src/domain/metrics";
import { isScheduledOn, timesPerDayOf } from "../../src/domain/lens";
import { todayKey, weekdayOf } from "../../src/domain/dates";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { HabitsSkeleton } from "../../src/features/boot/Skeletons";
import { useSkeletonGate } from "../../src/features/boot/useSkeletonGate";

// Tab Hábitos: lista real de hábitos (DESIGN-TOKENS §6). Datos vía snapshot del
// api-client; marcar/desmarcar con optimistic update. PetZone y card de progreso
// llegan en la Fase 2.
export default function HabitosScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { habits, completions, index, daysByItem, tags, isLoading, isError, refetch } =
    useHabits();
  const showSkeleton = useSkeletonGate(isLoading);
  const router = useRouter();
  const day = todayKey();
  const weekday = weekdayOf(new Date());
  // Hábito cuyo menú de opciones está abierto (mantener apretada la fila).
  const [itemMenu, setItemMenu] = useState<Item | null>(null);

  const bottomPad = TAB_BAR_CLEARANCE + insets.bottom;

  // Solo los programados para HOY (mismo criterio que Rutinas): un hábito con
  // días específicos no debe verse ni poder completarse fuera de esos días. La
  // card de progreso sigue recibiendo `habits` completo (rachas activas, etc.
  // no son "de hoy").
  const todayHabits = useMemo(
    () => habits.filter((it) => isScheduledOn(it, weekday)),
    [habits, weekday],
  );

  // renderItem ESTABLE (antes se recreaba en cada render y anulaba el memo de
  // HabitRow). Depende solo de refs que cambian con el snapshot.
  const renderItem = useCallback(
    ({ item }: { item: Item }) => (
      <HabitRow
        item={item}
        count={countOf(index, item.id, day)}
        target={timesPerDayOf(item)}
        streak={currentStreakFrom(item, daysByItem)}
        tags={tags}
        index={index}
        onLongPress={() => setItemMenu(item)}
      />
    ),
    [index, daysByItem, tags, day],
  );

  const header = useMemo(
    () => (
      <View style={styles.progressWrap}>
        <PetZone />
        <ProgressCard habits={habits} completions={completions} daysByItem={daysByItem} />
      </View>
    ),
    [styles.progressWrap, habits, completions, daysByItem],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{tr("tabs.tabbar.habitos")}</Text>
        <Text style={styles.subtitle}>{tr("tabs.habitos.subtitulo")}</Text>
      </View>

      {showSkeleton ? (
        // Armazón con la zona de la mascota, la card de progreso y las filas: es
        // la pantalla más pesada, y la que peor se sentía con una ruedita sola.
        <View style={styles.flex}>
          <HabitsSkeleton />
        </View>
      ) : isError ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <Text style={styles.stateLead}>{tr("tabs.habitos.errorCarga")}</Text>
          <Text style={styles.stateSub}>{tr("tabs.habitos.errorCargaSub")}</Text>
          <View style={styles.retry}>
            <Button title={tr("common.reintentar")} variant="ghost" onPress={refetch} />
          </View>
        </View>
      ) : (
        <FlatList
          data={todayHabits}
          keyExtractor={(item) => item.id}
          style={styles.flex}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
          // Montar la pantalla no debe costar 30 filas de una: cada una trae su
          // SwipeRow (gesture handler), su check animado y 14 celdas de heatmap.
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews
          ListHeaderComponent={header}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyMark}>🦎</Text>
              {habits.length > 0 ? (
                <>
                  <Text style={styles.stateLead}>{tr("tabs.habitos.sinHabitosHoy")}</Text>
                  <Text style={styles.stateSub}>{tr("tabs.habitos.sinHabitosHoySub")}</Text>
                </>
              ) : (
                <>
                  <Text style={styles.stateLead}>{tr("tabs.habitos.sinHabitos")}</Text>
                  <Text style={styles.stateSub}>{tr("tabs.habitos.sinHabitosSub")}</Text>
                </>
              )}
            </View>
          }
          renderItem={renderItem}
        />
      )}

      {/* "Editar" acá lleva al detalle del hábito (esta pantalla no monta el
          formulario de creación). */}
      <ItemOptionsSheet
        item={itemMenu}
        onEdit={(it) => router.push({ pathname: "/habito/[id]", params: { id: it.id } })}
        onClose={() => setItemMenu(null)}
      />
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
    progressWrap: { marginBottom: t.spacing.xs, gap: t.spacing.sm },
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
