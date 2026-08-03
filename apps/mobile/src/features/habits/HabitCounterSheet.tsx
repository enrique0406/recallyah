import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { Item } from "@recallyah/schemas";
import { Minus, Plus, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { ProgressRing } from "./ProgressRing";
import { SNAPSHOT_KEY, fetchSnapshot } from "./api";
import { useSetCount } from "./useSetCount";
import { stripTags } from "./tags";
import { playToggle, playRemove } from "../../lib/sound";
import { tapHaptic } from "../../lib/haptics";
import { timesPerDayOf } from "../../domain/lens";
import { completionCountOf } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";

// Medio-modal de completado (HabitCounterSheet del web): anillo con las veces
// hechas (X/N) + botones +/− para registrar cada vez. Se monta una vez (via
// CounterSheetProvider) y lo abre useCounterSheet desde Hábitos o Rutinas.
// El día es siempre HOY (el check registra el presente).
export function HabitCounterSheet({
  item,
  onClose,
}: {
  item: Item | null;
  onClose: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const setCount = useSetCount();
  const day = todayKey();

  // Mantiene el último item durante la animación de cierre (item pasa a null
  // antes de que la hoja termine de bajar).
  const [shown, setShown] = useState<Item | null>(item);
  useEffect(() => {
    if (item) setShown(item);
  }, [item]);

  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const completions = data?.completions ?? [];

  const target = shown ? timesPerDayOf(shown) : 1;
  const count = shown ? completionCountOf(shown.id, day, completions) : 0;
  const ratio = target > 0 ? Math.min(count, target) / target : 0;
  const left = Math.max(0, target - count);
  const name = shown ? stripTags(shown.text) || shown.text : "";

  const bump = (delta: number) => {
    if (!shown) return;
    tapHaptic();
    if (delta > 0) playToggle(true);
    else playRemove();
    setCount(shown.id, day, count + delta);
  };

  return (
    <BottomSheet visible={!!item} onClose={onClose}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {name}
        </Text>
        <Pressable style={styles.x} onPress={onClose} accessibilityLabel={tr("common.cerrar")}>
          <X size={18} color={t.colors.textSoft} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <ProgressRing ratio={ratio} size={168} stroke={15} label={`${count}/${target}`} />

        <View style={styles.controls}>
          <Pressable
            style={[styles.btn, count <= 0 && styles.btnDisabled]}
            onPress={() => bump(-1)}
            disabled={count <= 0}
            accessibilityLabel={tr("habits.contador.quitar")}
          >
            <Minus size={24} color={t.colors.text} />
          </Pressable>
          <Pressable
            style={[styles.btn, styles.btnAdd, count >= target && styles.btnDisabled]}
            onPress={() => bump(1)}
            disabled={count >= target}
            accessibilityLabel={tr("habits.contador.sumar")}
          >
            <Plus size={24} color={t.colors.onAccent} />
          </Pressable>
        </View>

        <Text style={styles.hint}>
          {count >= target
            ? tr("habits.contador.completo")
            : tr("habits.contador.faltan", { count: left })}
        </Text>
      </View>
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    head: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: t.spacing.md,
    },
    title: {
      flex: 1,
      fontSize: t.fontSize.brand,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
    },
    x: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    body: { alignItems: "center", gap: t.spacing.xl, paddingVertical: t.spacing.xl },
    controls: { flexDirection: "row", alignItems: "center", gap: t.spacing.xxl },
    btn: {
      width: 60,
      height: 60,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    btnAdd: { backgroundColor: t.colors.accent, ...t.shadow.raised },
    btnDisabled: { opacity: 0.4 },
    hint: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
    },
  });
