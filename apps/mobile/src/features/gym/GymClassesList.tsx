import { useMemo, useState } from "react";
import { EmptyGecko } from "../../components/EmptyGecko";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { vibrar } from "../../lib/sound";
import { brandFonts } from "../../theme/fonts";
import { useTheme } from "../../theme/useTheme";
import { GYM_CLASSES_KEY, respondToClass, useGymClasses, type GymClassItem } from "./useGymClasses";

// Sección "Clases" de Inicio. Las publica el gimnasio; aquí solo se responden.
// Estilo sobrio (Oscar, 17 oct): filas con borde fino, la hora a la izquierda.

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function useDayLabel() {
  const { t, i18n } = useTranslation();
  return (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 86_400_000);
    if (dayKey(d) === dayKey(now)) return t("clases.hoy");
    if (dayKey(d) === dayKey(tomorrow)) return t("clases.manana");
    return new Intl.DateTimeFormat(i18n.language, { weekday: "long", day: "numeric", month: "long" }).format(d);
  };
}

export function useClock() {
  const { i18n } = useTranslation();
  return (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function GymClassesList({ bottomPad }: { bottomPad: number }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const { data, isLoading } = useGymClasses();
  const dayLabel = useDayLabel();
  const clock = useClock();
  const [busy, setBusy] = useState<string | null>(null);

  const groups = useMemo(() => {
    const out: { label: string; items: GymClassItem[] }[] = [];
    for (const c of data?.classes ?? []) {
      const label = dayLabel(c.startsAt);
      const g = out.find((x) => x.label === label);
      if (g) g.items.push(c);
      else out.push({ label, items: [c] });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const open = (id: string, apuntar = false) => router.push(`/clase/${id}${apuntar ? "?apuntar=1" : ""}` as unknown as Href);

  async function decline(c: GymClassItem) {
    setBusy(c.id);
    try {
      await respondToClass(c.id, { status: "declined" });
      vibrar("modal-abre");
      await qc.invalidateQueries({ queryKey: GYM_CLASSES_KEY });
    } finally {
      setBusy(null);
    }
  }

  if (isLoading) return <ActivityIndicator style={{ marginTop: 32 }} color={t.colors.accent} />;
  const gym = data?.classes[0]?.gym;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]} showsVerticalScrollIndicator={false}>
      <View style={[styles.head, { borderBottomColor: t.colors.border }]}>
        <Text style={[styles.headGym, { color: t.colors.textSoft }]} numberOfLines={1}>
          {(gym ?? "").toUpperCase()}
        </Text>
        <Text style={[styles.headNote, { color: t.colors.textFaint }]} numberOfLines={1}>
          {tr("clases.header")}
        </Text>
      </View>

      {groups.length === 0 ? <EmptyGecko>{tr("clases.sinClases")}</EmptyGecko> : null}

      {groups.map((g) => (
        <View key={g.label} style={styles.group}>
          <Text style={[styles.groupLabel, { color: t.colors.textSoft }]}>{g.label}</Text>
          {g.items.map((c) => {
            const mine = c.response?.status;
            const spots = c.capacity != null ? tr("clases.cupos", { n: c.seatsTaken, total: c.capacity }) : null;
            return (
              <Pressable
                key={c.id}
                onPress={() => open(c.id)}
                style={[styles.card, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}
                accessibilityRole="button"
              >
                <View style={[styles.time, { borderRightColor: t.colors.border }]}>
                  <Text style={[styles.timeTxt, { color: t.colors.text }]}>{clock(c.startsAt)}</Text>
                  <Text style={[styles.timeSub, { color: t.colors.textFaint }]}>{tr("clases.min", { n: c.durationMin })}</Text>
                </View>
                <View style={styles.body}>
                  <View style={styles.bodyTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.title, { color: t.colors.text }]} numberOfLines={1}>
                        {c.title}
                      </Text>
                      <Text style={[styles.meta, { color: t.colors.textFaint }]} numberOfLines={1}>
                        {[c.instructor, c.location, spots].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    {mine === "going" ? (
                      <View style={[styles.tag, { backgroundColor: "rgba(61,184,126,0.16)" }]}>
                        <Text style={[styles.tagTxt, { color: "#2FA46F" }]}>{tr("clases.apuntado")}</Text>
                      </View>
                    ) : mine === "declined" ? (
                      <View style={[styles.tag, { backgroundColor: t.colors.surface2 }]}>
                        <Text style={[styles.tagTxt, { color: t.colors.textFaint }]}>{tr("clases.noVas")}</Text>
                      </View>
                    ) : c.full ? (
                      <View style={[styles.tag, { backgroundColor: t.colors.surface2 }]}>
                        <Text style={[styles.tagTxt, { color: t.colors.textFaint }]}>{tr("clases.cupoLleno")}</Text>
                      </View>
                    ) : null}
                  </View>

                  {!mine && !c.full ? (
                    <View style={styles.actions}>
                      <Pressable
                        onPress={() => open(c.id, true)}
                        style={[styles.btn, { backgroundColor: t.colors.accent, flex: 1 }]}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.btnTxt, { color: t.colors.onAccent }]}>{tr("clases.meApunto")}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void decline(c)}
                        disabled={busy === c.id}
                        style={[styles.btn, styles.btnGhost, { borderColor: t.colors.border, width: 96 }]}
                        accessibilityRole="button"
                      >
                        {busy === c.id ? (
                          <ActivityIndicator size="small" color={t.colors.textSoft} />
                        ) : (
                          <Text style={[styles.btnTxt, { color: t.colors.textSoft }]}>{tr("clases.noPuedo")}</Text>
                        )}
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 18, gap: 14 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, paddingBottom: 8, gap: 10 },
  headGym: { fontFamily: brandFonts.h700, fontSize: 11, letterSpacing: 1 },
  headNote: { fontFamily: brandFonts.body600, fontSize: 11, flexShrink: 1 },
  empty: { fontFamily: brandFonts.body600, fontSize: 14, textAlign: "center", marginTop: 28 },
  group: { gap: 8 },
  groupLabel: { fontFamily: brandFonts.h700, fontSize: 12, textTransform: "capitalize" },
  card: { flexDirection: "row", borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  time: { width: 68, alignItems: "center", justifyContent: "center", borderRightWidth: 1, paddingVertical: 12 },
  timeTxt: { fontFamily: brandFonts.h800, fontSize: 17 },
  timeSub: { fontFamily: brandFonts.body600, fontSize: 11 },
  body: { flex: 1, paddingHorizontal: 13, paddingVertical: 11, gap: 9 },
  bodyTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: { fontFamily: brandFonts.h800, fontSize: 15 },
  meta: { fontFamily: brandFonts.body600, fontSize: 12, marginTop: 1 },
  tag: { borderRadius: 6, paddingHorizontal: 8, height: 22, justifyContent: "center" },
  tagTxt: { fontFamily: brandFonts.h700, fontSize: 11 },
  actions: { flexDirection: "row", gap: 6 },
  btn: { height: 34, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  btnGhost: { borderWidth: 1 },
  btnTxt: { fontFamily: brandFonts.h800, fontSize: 13 },
});
