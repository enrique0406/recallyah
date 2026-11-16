import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { brandFonts } from "../src/theme/fonts";
import {
  HabitsSkeleton,
  LeaguesSkeleton,
  NotesSkeleton,
  RoutinesSkeleton,
} from "../src/features/boot/Skeletons";

// Vista previa de los armazones de carga (solo desarrollo, como /racha-preview): se ven con calma,
// sin esperar el arranque. Ruta /skeletons-preview?s=hoy|habitos|notas|ligas
const OPTIONS = [
  ["hoy", "Hoy"],
  ["habitos", "Hábitos"],
  ["notas", "Notas"],
  ["ligas", "Ligas"],
] as const;

export default function SkeletonsPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <SkeletonsPreviewDev />;
}

function SkeletonsPreviewDev() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { s: which = "hoy" } = useLocalSearchParams<{ s?: string }>();

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.bar}>
        {OPTIONS.map(([key, label]) => (
          <Pressable key={key} style={[s.pill, which === key && s.pillOn]} onPress={() => router.setParams({ s: key })}>
            <Text style={[s.pillText, which === key && s.pillTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false}>
        {which === "hoy" && <RoutinesSkeleton />}
        {which === "habitos" && <HabitsSkeleton />}
        {which === "notas" && <NotesSkeleton />}
        {which === "ligas" && <LeaguesSkeleton />}
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.colors.bg },
    bar: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 14, paddingVertical: 8 },
    pill: { paddingHorizontal: 12, height: 30, borderRadius: 15, justifyContent: "center", backgroundColor: t.colors.surface2 },
    pillOn: { backgroundColor: t.colors.accent },
    pillText: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textSoft },
    pillTextOn: { color: t.colors.onAccent },
  });
