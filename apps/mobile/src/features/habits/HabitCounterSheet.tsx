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
import { tapHaptic, successHaptic } from "../../lib/haptics";
import { celebrate } from "../celebration/confetti";
import { repDurationMinOf, timesPerDayOf } from "../../domain/lens";
import { completionCountOf, timerEndsAtOf } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";
import { clearRepTimer, finishDueTimer, startRepTimer } from "./sessionTimer";

function fmtRemain(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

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
  const [, setTick] = useState(0);

  const [shown, setShown] = useState<Item | null>(item);
  useEffect(() => {
    if (item) setShown(item);
  }, [item]);

  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const completions = data?.completions ?? [];

  const target = shown ? timesPerDayOf(shown) : 1;
  const count = shown ? completionCountOf(shown.id, day, completions) : 0;
  const durationMin = shown ? repDurationMinOf(shown) : undefined;
  const timerEndsAt = shown ? timerEndsAtOf(shown.id, day, completions) : undefined;
  const endsMs = timerEndsAt ? Date.parse(timerEndsAt) : 0;
  const running = !!endsMs && endsMs > Date.now();
  const remain = running ? endsMs - Date.now() : 0;
  const ratio = target > 0 ? Math.min(count, target) / target : 0;
  const left = Math.max(0, target - count);
  const name = shown ? stripTags(shown.text) || shown.text : "";
  const nextRep = Math.min(count + 1, target);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [running, timerEndsAt]);

  useEffect(() => {
    if (!shown || !timerEndsAt || Date.parse(timerEndsAt) > Date.now()) return;
    void finishDueTimer(shown, day, count, timerEndsAt, setCount).then((added) => {
      if (added && count + 1 >= target) {
        successHaptic();
        celebrate();
      }
    });
  }, [shown, timerEndsAt, count, day, setCount, target]);

  const bump = (delta: number) => {
    if (!shown || durationMin) return;
    tapHaptic();
    if (delta > 0) playToggle(true);
    else playRemove();
    setCount(shown.id, day, count + delta, null);
  };

  const start = () => {
    if (!shown || !durationMin || running || count >= target) return;
    tapHaptic();
    void startRepTimer(shown, day, count, durationMin, setCount);
  };

  const cancel = () => {
    if (!shown) return;
    tapHaptic();
    playRemove();
    void clearRepTimer(shown.id, day, count, setCount);
  };

  const timed = !!durationMin;
  const label = timed
    ? count >= target
      ? `${count}/${target}`
      : tr("habits.contador.de", { current: nextRep, target })
    : `${count}/${target}`;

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
        <ProgressRing
          ratio={timed && running ? 1 - remain / (durationMin! * 60_000) : ratio}
          size={168}
          stroke={15}
          label={running ? fmtRemain(remain) : label}
        />

        {timed ? (
          <View style={styles.controls}>
            {running ? (
              <Pressable style={styles.btn} onPress={cancel} accessibilityLabel={tr("habits.contador.cancelar")}>
                <Text style={styles.btnText}>{tr("habits.contador.cancelar")}</Text>
              </Pressable>
            ) : count >= target ? (
              <Pressable
                style={[styles.btn, count <= 0 && styles.btnDisabled]}
                onPress={() => {
                  tapHaptic();
                  playRemove();
                  setCount(shown!.id, day, Math.max(0, count - 1), null);
                }}
                disabled={count <= 0}
                accessibilityLabel={tr("habits.contador.quitar")}
              >
                <Minus size={24} color={t.colors.text} />
              </Pressable>
            ) : (
              <Pressable style={[styles.btn, styles.btnAdd]} onPress={start} accessibilityLabel={tr("habits.contador.iniciar")}>
                <Text style={styles.btnAddText}>{tr("habits.contador.iniciar")}</Text>
              </Pressable>
            )}
          </View>
        ) : (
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
        )}

        <Text style={styles.hint}>
          {count >= target
            ? tr("habits.contador.completo")
            : timed
              ? running
                ? tr("habits.contador.enCurso")
                : tr("habits.contador.de", { current: nextRep, target })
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
      minWidth: 60,
      height: 60,
      paddingHorizontal: 18,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    btnAdd: { backgroundColor: t.colors.accent, ...t.shadow.raised },
    btnDisabled: { opacity: 0.4 },
    btnText: { fontSize: 15, fontFamily: brandFonts.h700, color: t.colors.text },
    btnAddText: { fontSize: 16, fontFamily: brandFonts.h800, color: t.colors.onAccent },
    hint: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
    },
  });
