import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Button } from "../../src/components";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useHabits } from "../../src/features/habits/useHabits";
import { PetZone } from "../../src/features/habits/PetZone";
import { Progress90 } from "../../src/features/habits/Progress90";
import { Desafios } from "../../src/features/habits/Desafios";
import { DuoDesafio } from "../../src/features/habits/DuoDesafio";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { HabitsSkeleton } from "../../src/features/boot/Skeletons";
import { useSkeletonGate } from "../../src/features/boot/useSkeletonGate";
import { FONDO_FLOOR_Y, FONDO_H, fondoById } from "../../src/features/habits/fondos";
import { FondoLayer, fondoHeight } from "../../src/features/habits/fondos/FondoLayer";
import { useFondoActivo } from "../../src/features/habits/fondos/useFondosTiene";

// Hábitos (spec Parte 3.1, habitos-fondos-comparacion.png): sin título ni
// subtítulo, sin monedas ni IA (se ocultan en el layout de tabs), el gecko arriba
// integrado al fondo (sin caja), el modal Progreso y la sección Desafíos. Sin la
// lista de hábitos ni el menú de mantener presionado (3.1.7 y 3.1.8).
export default function HabitosScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { habits, completions, isLoading, isError, refetch } = useHabits();
  const showSkeleton = useSkeletonGate(isLoading);
  const fondo = fondoById(useFondoActivo());
  const [feetY, setFeetY] = useState<number | null>(null);

  const bottomPad = TAB_BAR_CLEARANCE + insets.bottom;
  // Los pies del gecko van sobre la plataforma del fondo (74 % del alto del dibujo).
  const platformY = (fondoHeight(width) * FONDO_FLOOR_Y) / FONDO_H;
  // El fondo va DENTRO del scroll (Oscar: debe moverse con la pantalla). El
  // contenido arranca en y=0 de la pantalla; el espaciador deja libre la barra
  // de estado y pone los pies del gecko sobre la plataforma.
  const spacer = fondo.html && feetY != null ? Math.max(insets.top, platformY - feetY) : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: fondo.html ? fondo.floor : t.colors.bg }]}>
      <SafeAreaView style={styles.flex} edges={[]}>
        {showSkeleton ? (
          <View style={[styles.flex, { paddingTop: insets.top }]}>
            <HabitsSkeleton />
          </View>
        ) : isError ? (
          <View style={[styles.center, { paddingBottom: bottomPad }]}>
            <Text style={styles.stateLead}>{tr("tabs.habitos.errorCarga")}</Text>
            <Text style={styles.stateSub}>{tr("tabs.habitos.errorCargaSub")}</Text>
            <Button title={tr("common.reintentar")} variant="ghost" onPress={refetch} />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
            showsVerticalScrollIndicator={false}
          >
            {fondo.html ? (
              <View style={[styles.fondo, { height: fondoHeight(width) }]} pointerEvents="none">
                <FondoLayer fondo={fondo} />
              </View>
            ) : null}
            <View style={{ height: spacer }} />
            <PetZone dark={fondo.dark} onFeetY={setFeetY} />
            <Progress90 habits={habits} completions={completions} />
            {/* Desafíos (spec 3.3): 3 diarios + 1 semanal, dan cofres. */}
            <Desafios dark={fondo.dark} />
            <DuoDesafio dark={fondo.dark} />
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1 },
    fondo: { position: "absolute", top: 0, left: 0, right: 0 },
    flex: { flex: 1 },
    content: { paddingHorizontal: t.spacing.lg, gap: t.spacing.lg },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.md, padding: t.spacing.xxl },
    stateLead: { fontSize: t.fontSize.button, fontFamily: brandFonts.h700, color: t.colors.text, textAlign: "center" },
    stateSub: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft, textAlign: "center" },
    section: { fontFamily: brandFonts.h700, fontSize: 13, letterSpacing: 0.5, color: t.colors.textFaint, marginBottom: -6 },
    challenges: {
      minHeight: 110,
      borderRadius: t.radius.lg,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: t.colors.border,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.lg,
    },
    challengesText: { fontFamily: brandFonts.h700, color: t.colors.textFaint, textAlign: "center" },
  });
