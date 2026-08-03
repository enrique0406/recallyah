import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { useHabits } from "../../src/features/habits/useHabits";
import { HabitDetail } from "../../src/features/habits/HabitDetail";
import { brandFonts } from "../../src/theme/fonts";

// Pantalla de detalle de un hábito (push desde la lista). Full-screen fuera de
// las tabs. Lee el id de la ruta y busca el hábito en el snapshot.
export default function HabitDetailScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { habits, completions, tags } = useHabits();

  const item = habits.find((h) => h.id === id);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.bar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={tr("common.volver")}
          style={styles.backBtn}
        >
          <ChevronLeft size={26} color={t.colors.text} />
        </Pressable>
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + t.spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        {item ? (
          <HabitDetail item={item} completions={completions} tags={tags} onClose={() => router.back()} />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyMark}>🦎</Text>
            <Text style={styles.emptyText}>{tr("tabs.habito.noExiste")}</Text>
          </View>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    bar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: t.spacing.sm,
      paddingVertical: t.spacing.sm,
    },
    backBtn: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: t.radius.full,
    },
    content: { padding: t.spacing.lg, paddingTop: t.spacing.xs },
    empty: { alignItems: "center", paddingVertical: 48, gap: t.spacing.sm },
    emptyMark: { fontSize: 44, opacity: 0.5 },
    emptyText: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
    },
  });
