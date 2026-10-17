import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react-native";
import type { GeckoType } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { intlLocale } from "../../src/domain/dates";
import { geckoName } from "../../src/domain/pet";
import { dialogConfirm } from "../../src/shell/dialog";
import { useAuth } from "../../src/auth/AuthContext";
import { FRIENDS_KEY, avatarImg, fetchFriend, removeFriend } from "../../src/features/friends/api";
import { addLeagueFriend } from "../../src/features/ligas/retos";
import { playFx } from "../../src/lib/sound";

// Perfil de un amigo (spec 6.3 + decisiones de Oscar): encabezado (personaje,
// nombre, día en que se unió) · resumen (racha, XP, liga, personajes con su
// fase) · progreso él vs. usted (hábitos de hoy y totales) · eliminar.
// TODO(Parte 5): "Retar" con apuesta y desafío en dúo, cuando estén las reglas.
export default function PerfilAmigo() {
  const { id, name, avatar, xp, bot } = useLocalSearchParams<{ id: string; name?: string; avatar?: string; xp?: string; bot?: string }>();
  const esBot = bot === "1";
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data } = useQuery({ queryKey: ["friend", id], queryFn: () => fetchFriend(id), enabled: !esBot });
  // Desde Ligas puede ser alguien que todavía no es amigo: se ofrece agregarlo.
  const [agregado, setAgregado] = useState(false);
  const noAmigo = data?.esAmigo === false && !agregado;
  const agregar = async () => {
    if (!data) return;
    await addLeagueFriend(data.id).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: FRIENDS_KEY });
    playFx("recibir");
    setAgregado(true);
  };

  const eliminar = async () => {
    if (!data) return;
    const ok = await dialogConfirm({
      title: tr("amigos.eliminarTitulo", { nombre: data.name ?? "" }),
      message: tr("amigos.eliminarMsg"),
      confirmText: tr("amigos.eliminar"),
      cancelText: tr("inventario.cancelar"),
    });
    if (!ok) return;
    await removeFriend(data.id).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: FRIENDS_KEY });
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ChevronLeft size={26} color={t.colors.text} />
        </Pressable>
      </View>
      {esBot ? (
        // Jugador de la liga que no es una persona: solo nombre y XP.
        <View style={styles.body}>
          <View style={styles.head}>
            <Image source={avatarImg(avatar)} style={styles.avatar} />
            <Text style={styles.name}>{name || "—"}</Text>
            <Text style={styles.joined}>
              {tr("liga.jugadorLiga")} · {tr("liga.xp", { n: Number(xp ?? 0) })}
            </Text>
          </View>
        </View>
      ) : !data ? (
        <ActivityIndicator style={{ flex: 1 }} color={t.colors.accent} />
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.head}>
            <Image source={avatarImg(data.avatar)} style={styles.avatar} />
            <Text style={styles.name}>{data.name ?? "—"}</Text>
            <Text style={styles.joined}>
              {tr("amigos.unido", {
                fecha: new Intl.DateTimeFormat(intlLocale(), { day: "numeric", month: "long", year: "numeric" }).format(
                  new Date(`${data.unido}T12:00:00`),
                ),
              })}
            </Text>
          </View>

          <Text style={styles.section}>{tr("amigos.resumen")}</Text>
          <View style={styles.grid}>
            <Stat n={String(data.racha)} label={tr("amigos.racha")} styles={styles} />
            <Stat n={String(data.xp)} label={tr("amigos.xp")} styles={styles} />
            <Stat n={data.liga ?? tr("amigos.sinLiga")} label={tr("amigos.liga")} styles={styles} />
          </View>

          {data.geckos.length ? (
            <>
              <Text style={styles.section}>{tr("amigos.personajes")}</Text>
              <View style={styles.geckos}>
                {data.geckos.map((g) => {
                  // Oscar (16 oct): solo nombre y fase, sin imagen.
                  return (
                    <View key={g.tipo} style={[styles.stat, styles.gecko]}>
                      <Text style={styles.statN} numberOfLines={1} adjustsFontSizeToFit>
                        {geckoName(g.tipo as GeckoType)}
                      </Text>
                      <Text style={styles.statLbl}>{tr("amigos.fase", { n: g.fase })}</Text>
                    </View>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={styles.section}>{tr("amigos.progreso")}</Text>
          <Compare label={tr("amigos.hoyHabitos")} yo={data.comparacion.yo.habitosHoy} el={data.comparacion.el.habitosHoy} name={data.name ?? "—"} styles={styles} t={t} you={user?.name ?? tr("amigos.tu")} />
          <Compare label={tr("amigos.habitos")} yo={data.comparacion.yo.habitos} el={data.comparacion.el.habitos} name={data.name ?? "—"} styles={styles} t={t} you={user?.name ?? tr("amigos.tu")} />
          <Compare label={tr("amigos.rutinas")} yo={data.comparacion.yo.rutinas} el={data.comparacion.el.rutinas} name={data.name ?? "—"} styles={styles} t={t} you={user?.name ?? tr("amigos.tu")} />
          <Compare label={tr("amigos.eventos")} yo={data.comparacion.yo.eventos} el={data.comparacion.el.eventos} name={data.name ?? "—"} styles={styles} t={t} you={user?.name ?? tr("amigos.tu")} />

          {noAmigo ? (
            <Pressable onPress={() => void agregar()} style={styles.add} accessibilityRole="button">
              <Text style={styles.addTxt}>{tr("liga.agregarAmigo")}</Text>
            </Pressable>
          ) : agregado ? (
            <Text style={styles.joined}>{tr("liga.yaAmigos")}</Text>
          ) : (
            <Pressable onPress={() => void eliminar()} style={styles.remove} accessibilityRole="button">
              <Text style={styles.removeTxt}>{tr("amigos.eliminar")}</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Stat({ n, label, styles }: { n: string; label: string; styles: Styles }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN} numberOfLines={1} adjustsFontSizeToFit>
        {n}
      </Text>
      <Text style={styles.statLbl}>{label}</Text>
    </View>
  );
}

// Barras "usted vs. su amigo" para un número.
function Compare({ label, yo, el, name, you, styles, t }: { label: string; yo: number; el: number; name: string; you: string; styles: Styles; t: Theme }) {
  const max = Math.max(1, yo, el);
  return (
    <View style={styles.cmp}>
      <Text style={styles.cmpLbl}>{label}</Text>
      {[
        { who: you, n: yo, color: t.colors.streak },
        { who: name, n: el, color: t.colors.accent },
      ].map((r) => (
        <View key={r.who} style={styles.cmpRow}>
          <Text style={styles.cmpWho} numberOfLines={1}>
            {r.who}
          </Text>
          <View style={styles.cmpTrack}>
            <View style={[styles.cmpFill, { width: `${(r.n / max) * 100}%`, backgroundColor: r.color }]} />
          </View>
          <Text style={styles.cmpN}>{r.n}</Text>
        </View>
      ))}
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    bar: { paddingHorizontal: 16, paddingVertical: 8 },
    body: { paddingHorizontal: 16, paddingBottom: 48, gap: 12 },
    head: { alignItems: "center", gap: 4 },
    avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: t.colors.surface2 },
    name: { fontFamily: brandFonts.h800, fontSize: 22, color: t.colors.text },
    joined: { fontFamily: brandFonts.body500, fontSize: 14, color: t.colors.textFaint },
    section: { fontFamily: brandFonts.h800, fontSize: 17, color: t.colors.text, marginTop: 8 },
    grid: { flexDirection: "row", gap: 10 },
    stat: { flex: 1, backgroundColor: t.colors.surface, borderRadius: 14, borderWidth: 1, borderColor: t.colors.border, paddingVertical: 8, paddingHorizontal: 6, alignItems: "center", gap: 0 },
    statN: { fontFamily: brandFonts.h800, fontSize: 17, color: t.colors.text },
    statLbl: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textFaint },
    geckos: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    gecko: { alignItems: "center", width: "30%" },
    geckoImg: { width: 56, height: 56 },
    geckoTxt: { fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.text, textAlign: "center" },
    cmp: { backgroundColor: t.colors.surface, borderRadius: 14, borderWidth: 1, borderColor: t.colors.border, paddingVertical: 8, paddingHorizontal: 10, gap: 4 },
    cmpLbl: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.text },
    cmpRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    cmpWho: { width: 72, fontFamily: brandFonts.body600, fontSize: 12, color: t.colors.textFaint },
    cmpTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: t.colors.surface2, overflow: "hidden" },
    cmpFill: { height: "100%", borderRadius: 5 },
    cmpN: { width: 36, textAlign: "right", fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.text },
    add: { alignSelf: "stretch", alignItems: "center", backgroundColor: t.colors.accent, borderRadius: 14, paddingVertical: 14, marginTop: 8 },
    addTxt: { fontFamily: brandFonts.h800, fontSize: 16, color: t.colors.onAccent },
    remove: { alignSelf: "center", paddingVertical: 14 },
    removeTxt: { fontFamily: brandFonts.body600, fontSize: 14, color: "#C0392B", textDecorationLine: "underline" },
  });
