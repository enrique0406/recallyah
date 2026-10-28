import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Sparkles, Trophy, Zap } from "lucide-react-native";
import type { GeckoType } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { intlLocale } from "../../src/domain/dates";
import { geckoName } from "../../src/domain/pet";
import { dialogConfirm } from "../../src/shell/dialog";
import { useAuth } from "../../src/auth/AuthContext";
import { FRIENDS_KEY, avatarImg, fetchFriend, removeFriend } from "../../src/features/friends/api";
import { addLeagueFriend } from "../../src/features/ligas/retos";
import { ShinyTier } from "../../src/features/ligas/ShinyTier";
import { MedalIcon } from "../../src/features/ligas/components/MedalIcon";
import { playFx } from "../../src/lib/sound";

// Colores por tier (mismo criterio visual que StreakBadge: anillo claro +
// gradiente oscuro). 1 Bronce · 2 Plata · 3 Oro · 4 Diamante · 5 Maestro.
const TIER_COLORS: Record<number, { a: string; b: string; ring: string }> = {
  1: { a: "#F3A96B", b: "#D07B33", ring: "#FFE2BE" },
  2: { a: "#C7D2DD", b: "#7C8B9A", ring: "#EAEEF2" },
  3: { a: "#FFE07A", b: "#E0A72E", ring: "#FFF1BF" },
  4: { a: "#8FE1FF", b: "#2F8FD1", ring: "#D5F3FF" },
  5: { a: "#C69BFF", b: "#6A2FD6", ring: "#E8D8FF" },
};

// Perfil de un amigo (spec 6.3 + decisiones de Oscar): encabezado (personaje,
// nombre, día en que se unió) · resumen (racha, XP, liga, personajes con su
// fase) · progreso él vs. usted (hábitos de hoy y totales) · eliminar.
// TODO(Parte 5): "Retar" con apuesta y desafío en dúo, cuando estén las reglas.
export default function PerfilAmigo() {
  const { id, name, avatar, xp, bot, rank, liga, tier } = useLocalSearchParams<{
    id: string;
    name?: string;
    avatar?: string;
    xp?: string;
    bot?: string;
    rank?: string;
    liga?: string;
    tier?: string;
  }>();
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
        // Jugador de la liga que no es una persona: mismo layout que un perfil
        // normal (encabezado + resumen), pero con un header de insignia por
        // tier (Oscar, 27 oct: "más pichudo") y tarjetas con ícono. Datos que
        // sí existen para un bot (posición, XP, liga). Sin geckos/progreso/
        // amigo: no aplican.
        <ScrollView contentContainerStyle={styles.botBody} showsVerticalScrollIndicator={false}>
          <BotHeader name={name} avatar={avatar} rank={rank} tier={Number(tier ?? 1)} styles={styles} />

          <Text style={styles.section}>{tr("amigos.resumen")}</Text>
          <View style={styles.botGrid}>
            <BotStat icon={<Trophy size={20} color="#B06A34" />} tint="#FBEADC" n={rank || "—"} label={tr("liga.posicion")} styles={styles} />
            <BotStat icon={<Zap size={20} color="#B5790A" fill="#FFC94D" />} tint="#FFF4D9" n={String(Number(xp ?? 0))} label={tr("amigos.xp")} styles={styles} />
            <BotStat
              icon={<ShinyTier tier={Number(tier ?? 1)} size={22} />}
              tint={TIER_COLORS[Number(tier ?? 1)]?.ring ?? TIER_COLORS[1].ring}
              n={liga || tr("amigos.sinLiga")}
              label={tr("amigos.liga")}
              styles={styles}
              small
            />
          </View>
        </ScrollView>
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

// Encabezado del perfil de bot: panel con degradé del tier de su liga (mismo
// criterio de color que StreakBadge), avatar con anillo brillante y, si va
// en el podio (1-2-3), la medalla superpuesta.
function BotHeader({ name, avatar, rank, tier, styles }: { name?: string; avatar?: string; rank?: string; tier: number; styles: Styles }) {
  const { t: tr } = useTranslation();
  const c = TIER_COLORS[tier] ?? TIER_COLORS[1];
  const place = Number(rank);
  const podio = place >= 1 && place <= 3 ? (place as 1 | 2 | 3) : null;
  return (
    <View style={styles.botHeaderWrap}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 60" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="botHead" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.a} />
            <Stop offset="1" stopColor={c.b} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={60} fill="url(#botHead)" />
      </Svg>
      <Animated.View entering={ZoomIn.springify().damping(11).mass(0.7)} style={[styles.botAvatarRing, { borderColor: c.ring }]}>
        <Image source={avatarImg(avatar)} style={styles.botAvatar} />
        {podio ? (
          <View style={styles.botMedal}>
            <MedalIcon position={podio} size={30} />
          </View>
        ) : null}
      </Animated.View>
      <Animated.Text entering={FadeInDown.delay(120).duration(300)} style={styles.botName} numberOfLines={1} adjustsFontSizeToFit>
        {name || "—"}
      </Animated.Text>
      <Animated.View entering={FadeInDown.delay(220).duration(300)} style={styles.botPill}>
        <Sparkles size={13} color="#fff" />
        <Text style={styles.botPillTxt}>{tr("liga.jugadorLiga")}</Text>
      </Animated.View>
    </View>
  );
}

function BotStat({ icon, n, label, tint, styles, small }: { icon: React.ReactNode; n: string; label: string; tint: string; styles: Styles; small?: boolean }) {
  return (
    <View style={styles.botStat}>
      <View style={[styles.botStatIcon, { backgroundColor: tint }]}>{icon}</View>
      <Text style={small ? styles.botStatNSmall : styles.statN} numberOfLines={1} adjustsFontSizeToFit>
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

    // Perfil de bot (Oscar, 27 oct: "más pichudo").
    botBody: { paddingHorizontal: 16, paddingBottom: 48, gap: 12 },
    botHeaderWrap: { alignItems: "center", paddingTop: 28, paddingBottom: 22, marginHorizontal: -16, overflow: "hidden" },
    botAvatarRing: { width: 104, height: 104, borderRadius: 52, borderWidth: 4, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center" },
    botAvatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: t.colors.surface2 },
    botMedal: { position: "absolute", right: -8, bottom: -6 },
    botName: { marginTop: 12, fontFamily: brandFonts.h800, fontSize: 24, color: "#fff", textShadowColor: "rgba(0,0,0,0.2)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
    botPill: { marginTop: 8, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(0,0,0,0.22)", borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12 },
    botPillTxt: { fontFamily: brandFonts.h700, fontSize: 12, color: "#fff", letterSpacing: 0.2 },
    botGrid: { flexDirection: "row", gap: 10 },
    botStat: { flex: 1, backgroundColor: t.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: t.colors.border, paddingVertical: 12, paddingHorizontal: 6, alignItems: "center", gap: 6 },
    botStatIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    botStatNSmall: { fontFamily: brandFonts.h800, fontSize: 14, color: t.colors.text },
  });
