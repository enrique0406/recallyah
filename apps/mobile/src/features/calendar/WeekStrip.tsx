import { useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import type { Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { eventsForDate, weeksAround } from "../../domain/calendar";
import { toDayKey, todayKey, weekdayShort, WEEKDAY_ORDER } from "../../domain/dates";

const WEEKS_BEFORE = 2;
const WEEKS_AFTER = 2;

interface Props {
  selected: string;
  onSelect: (day: string) => void;
  items: readonly Item[];
  fireDays: Set<string>;
  /**
   * Días en que se usó un PROTECTOR de racha: el círculo del día pasa de naranja
   * (fuego) a celeste (ver rutinas-v3-ejemplo.png, día 6). Salen de
   * snapshot.streakSaves (protector, video o pago).
   */
  shieldDays?: ReadonlySet<string>;
}

// Celeste del protector usado, tomado del ejemplo de Oscar.
const SHIELD = {
  light: { bg: "#CFE7FB", ink: "#2B8FE0" },
  dark: { bg: "rgba(59, 143, 224, 0.28)", ink: "#8CC4F5" },
};

export function WeekStrip({ selected, onSelect, items, fireDays, shieldDays }: Props) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const scrollRef = useRef<ScrollView>(null);
  const [pageW, setPageW] = useState(0);
  const today = todayKey();
  const weeks = useMemo(() => weeksAround(new Date(), WEEKS_BEFORE, WEEKS_AFTER), []);
  const todayIdx = WEEKS_BEFORE;

  return (
    <View style={styles.wrap}>
      <View style={styles.weekHeadRow}>
        {WEEKDAY_ORDER.map((d) => (
          <Text key={d} style={styles.weekHead}>
            {weekdayShort(d)}
          </Text>
        ))}
      </View>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.weekScroll}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w === pageW) return;
          setPageW(w);
          requestAnimationFrame(() => {
            scrollRef.current?.scrollTo({ x: todayIdx * w, animated: false });
          });
        }}
      >
        {weeks.map((week) => (
          <View key={toDayKey(week[0])} style={[styles.weekPage, pageW ? { width: pageW } : null]}>
            {week.map((date, col) => {
              const key = toDayKey(date);
              const isToday = key === today;
              const isSelected = key === selected;
              const hasEvents = eventsForDate(items, date).length > 0;
              const shield = !!shieldDays?.has(key);
              const fire = !shield && fireDays.has(key);
              const fireLeft = col > 0 && fireDays.has(toDayKey(week[col - 1]));
              const fireRight = col < 6 && fireDays.has(toDayKey(week[col + 1]));
              return (
                <Pressable
                  key={key}
                  style={styles.cell}
                  onPress={() => onSelect(key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={
                    date.getDate() +
                    (hasEvents ? `, ${tr("tabs.calendario.conEventos")}` : "") +
                    (fire ? `, ${tr("tabs.calendario.conRacha")}` : "")
                  }
                >
                  {fire && (
                    <Animated.View
                      entering={FadeIn.duration(240)}
                      style={[
                        styles.river,
                        {
                          borderTopLeftRadius: fireLeft ? 0 : 999,
                          borderBottomLeftRadius: fireLeft ? 0 : 999,
                          borderTopRightRadius: fireRight ? 0 : 999,
                          borderBottomRightRadius: fireRight ? 0 : 999,
                        },
                      ]}
                    />
                  )}
                  <View
                    style={[
                      styles.dayCircle,
                      isSelected && styles.daySelected,
                      !isSelected && isToday && styles.dayToday,
                      shield && !isSelected && styles.dayShield,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        fire && !isSelected && styles.dayFire,
                        isSelected && styles.dayNumSelected,
                        !isSelected && isToday && styles.dayNumToday,
                        shield && !isSelected && styles.dayNumShield,
                      ]}
                    >
                      {date.getDate()}
                    </Text>
                  </View>
                  {hasEvents && !fire && !shield && !isSelected && <View style={styles.dot} />}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: Theme) => {
  const shield = t.scheme === "dark" ? SHIELD.dark : SHIELD.light;
  return StyleSheet.create({
    wrap: { flexGrow: 0, flexShrink: 0, paddingBottom: 0 },
    weekScroll: { flexGrow: 0, flexShrink: 0, height: 40 },
    weekHeadRow: { flexDirection: "row", marginBottom: 6, paddingHorizontal: t.spacing.lg },
    weekHead: {
      flex: 1,
      textAlign: "center",
      fontSize: 10,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      textTransform: "uppercase",
    },
    weekPage: { flexDirection: "row", paddingHorizontal: t.spacing.lg },
    cell: { flex: 1, height: 40, alignItems: "center", justifyContent: "center" },
    river: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 5,
      bottom: 5,
      backgroundColor: "rgba(245, 158, 11, 0.18)",
    },
    dayCircle: {
      width: 30,
      height: 30,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    daySelected: { backgroundColor: t.colors.accent },
    dayToday: { borderWidth: 1.5, borderColor: t.colors.accent },
    dayNum: { fontSize: 13, fontFamily: brandFonts.body600, color: t.colors.text },
    dayFire: { color: t.colors.streak, fontFamily: brandFonts.h700 },
    dayNumSelected: { color: t.colors.onAccent, fontFamily: brandFonts.h700 },
    dayNumToday: { color: t.colors.accent, fontFamily: brandFonts.h700 },
    dayShield: { backgroundColor: shield.bg },
    dayNumShield: { color: shield.ink, fontFamily: brandFonts.h700 },
    dot: {
      position: "absolute",
      bottom: 5,
      width: 5,
      height: 5,
      borderRadius: 999,
      backgroundColor: t.colors.accent,
    },
  });
};
