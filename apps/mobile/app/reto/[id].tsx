import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Plus, Share2 } from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { useAuth } from "../../src/auth/AuthContext";
import { dialogConfirm } from "../../src/shell/dialog";
import { playFx } from "../../src/lib/sound";
import { COINS_KEY } from "../../src/features/coins/api";
import { FRIENDS_KEY, avatarImg, fetchFriends } from "../../src/features/friends/api";
import { RETOS_KEY, deleteReto, estadoReto, fetchRetos, inviteToReto, leaveReto, retoError } from "../../src/features/ligas/retos";

// Detalle de un reto (spec 5.3): estado, bote, tabla de jugadores, compartir el
// enlace/código, invitar amigos (+, mientras no empiece) y salir (modal: pierde
// lo apostado, Parte 7 fila 11). Al terminar: quién ganó (empate → se reparte).
export default function RetoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data } = useQuery({ queryKey: RETOS_KEY, queryFn: fetchRetos, refetchInterval: 60_000 });
  const reto = data?.retos.find((r) => r.id === id);
  const { data: amigos } = useQuery({ queryKey: FRIENDS_KEY, queryFn: fetchFriends });
  const [invitados, setInvitados] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Sonido al ver el resultado (una vez): ganar o perder (Oscar).
  const sonado = useRef(false);
  useEffect(() => {
    if (!reto || reto.status !== "finished" || sonado.current || !user) return;
    sonado.current = true;
    playFx(reto.winners.includes(user.id) ? "reto-gana" : "reto-pierde");
  }, [reto, user]);

  if (!reto) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator style={{ flex: 1 }} color={t.colors.accent} />
      </SafeAreaView>
    );
  }

  const moneda = tr(`inventario.${reto.currency}`);
  const yoGane = !!user && reto.winners.includes(user.id);
  const nombreGanador = reto.players.find((p) => p.userId === reto.winners[0])?.name ?? "—";
  const enJuego = reto.players.filter((p) => !p.left).map((p) => p.userId);

  const compartir = () => void Share.share({ message: tr("liga.mensaje", { nombre: reto.name, code: reto.inviteCode }) });

  const invitar = async (friendId: string) => {
    setError(null);
    try {
      await inviteToReto(reto.id, friendId);
      setInvitados((v) => [...v, friendId]);
    } catch (e) {
      setError(retoError(e, tr));
    }
  };

  const salir = async () => {
    const ok = await dialogConfirm({
      title: tr("liga.salirTitulo"),
      message: tr("liga.salirMsg"),
      confirmText: tr("liga.salir"),
      cancelText: tr("inventario.cancelar"),
    });
    if (!ok) return;
    await leaveReto(reto.id).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: RETOS_KEY });
    void qc.invalidateQueries({ queryKey: COINS_KEY });
    router.back();
  };

  // Quien creó el reto puede eliminarlo (Oscar, 16 oct): si seguía en juego,
  // el backend devuelve lo apostado a todos.
  const eliminar = async () => {
    const ok = await dialogConfirm({
      title: tr("liga.eliminarTitulo"),
      message: reto.status === "open" || reto.status === "active" ? tr("liga.eliminarMsg") : tr("liga.eliminarMsgFin"),
      confirmText: tr("liga.eliminar"),
      cancelText: tr("inventario.cancelar"),
    });
    if (!ok) return;
    try {
      await deleteReto(reto.id);
    } catch (e) {
      setError(retoError(e, tr));
      return;
    }
    void qc.invalidateQueries({ queryKey: RETOS_KEY });
    void qc.invalidateQueries({ queryKey: COINS_KEY });
    router.back();
  };

  const unidad = reto.type === "xp" || reto.type === "primero" ? " XP" : reto.type === "racha" ? " d" : "";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("common.volver")}>
          <ChevronLeft size={26} color={t.colors.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title}>{reto.name}</Text>
        <Text style={styles.muted}>
          {tr(`liga.t_${reto.type}`)}
          {reto.type === "primero" && reto.meta ? ` · ${reto.meta} XP` : ""} · {estadoReto(reto, tr)}
        </Text>

        <View style={styles.bote}>
          <Text style={styles.boteTxt}>{tr("liga.bote", { n: `${reto.bote} ${moneda}` })}</Text>
          <Text style={styles.muted}>
            {reto.bet} {moneda} × {reto.players.length}
          </Text>
        </View>

        {reto.status === "finished" ? (
          <View style={[styles.card, { borderColor: "#F2B705", borderWidth: 2 }]}>
            <Text style={styles.cardTitle}>
              {yoGane ? tr("liga.ganaste") : reto.winners.length > 1 ? tr("liga.empate") : tr("liga.ganador", { nombre: nombreGanador })}
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          {reto.players.map((p, i) => (
            <View key={p.userId} style={[styles.row, p.left && { opacity: 0.45 }]}>
              <Text style={styles.rank}>{i + 1}</Text>
              <Image source={avatarImg(p.avatar)} style={styles.img} />
              <Text style={styles.name} numberOfLines={1}>
                {p.name ?? "—"}
              </Text>
              {p.out ? <Text style={styles.out}>{tr("liga.fuera")}</Text> : null}
              <Text style={styles.score}>
                {p.score}
                {unidad}
              </Text>
            </View>
          ))}
        </View>

        {reto.status === "open" ? (
          <>
            <Pressable onPress={compartir} style={styles.share} accessibilityRole="button">
              <Share2 size={18} color="#2B1D2E" />
              <Text style={styles.shareTxt}>
                {tr("liga.compartir")} · {reto.inviteCode}
              </Text>
            </Pressable>

            <Text style={styles.section}>{tr("liga.invitar")}</Text>
            {!amigos || amigos.amigos.length === 0 ? (
              <Text style={styles.muted}>{tr("liga.sinAmigos")}</Text>
            ) : (
              amigos.amigos
                .filter((f) => !enJuego.includes(f.id))
                .map((f) => {
                  const ya = invitados.includes(f.id);
                  return (
                    <View key={f.id} style={styles.row}>
                      <Image source={avatarImg(f.avatar)} style={styles.img} />
                      <Text style={styles.name} numberOfLines={1}>
                        {f.name ?? "—"}
                      </Text>
                      {ya ? (
                        <Text style={styles.muted}>{tr("liga.invitado")}</Text>
                      ) : (
                        <Pressable onPress={() => void invitar(f.id)} style={styles.plus} accessibilityRole="button" accessibilityLabel={tr("liga.invitar")}>
                          <Plus size={20} color="#2B1D2E" />
                        </Pressable>
                      )}
                    </View>
                  );
                })
            )}
          </>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {(reto.status === "open" || reto.status === "active") && enJuego.includes(user?.id ?? "") ? (
          <Pressable onPress={() => void salir()} style={styles.leave} accessibilityRole="button">
            <Text style={styles.leaveTxt}>{tr("liga.salir")}</Text>
          </Pressable>
        ) : null}
        {reto.soyCreador ? (
          <Pressable onPress={() => void eliminar()} style={styles.leave} accessibilityRole="button">
            <Text style={styles.leaveTxt}>{tr("liga.eliminar")}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    bar: { paddingHorizontal: 16, paddingVertical: 8 },
    body: { padding: 16, gap: 10, paddingBottom: 48 },
    title: { fontFamily: brandFonts.h800, fontSize: 26, color: t.colors.text },
    muted: { fontFamily: brandFonts.body500, fontSize: 13, color: t.colors.textFaint },
    bote: { backgroundColor: "#FFF4D6", borderRadius: 18, padding: 14, alignItems: "center", gap: 2 },
    boteTxt: { fontFamily: brandFonts.h800, fontSize: 22, color: "#2B1D2E" },
    card: { backgroundColor: t.colors.surface, borderRadius: 18, borderWidth: 1, borderColor: t.colors.border, padding: 10, gap: 4 },
    cardTitle: { fontFamily: brandFonts.h800, fontSize: 17, color: t.colors.text, textAlign: "center" },
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
    rank: { width: 22, fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.textFaint, textAlign: "center" },
    img: { width: 36, height: 36, borderRadius: 18, backgroundColor: t.colors.surface2 },
    name: { flex: 1, fontFamily: brandFonts.h700, fontSize: 15, color: t.colors.text },
    out: { fontFamily: brandFonts.body600, fontSize: 11, color: "#C0392B" },
    score: { fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.text },
    section: { fontFamily: brandFonts.h700, fontSize: 12, letterSpacing: 0.5, color: t.colors.textFaint, textTransform: "uppercase", marginTop: 8 },
    share: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#F2B705", borderRadius: 999, paddingVertical: 14, borderBottomWidth: 4, borderBottomColor: "#C99400" },
    shareTxt: { fontFamily: brandFonts.h800, fontSize: 16, color: "#2B1D2E" },
    plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#F2B705", alignItems: "center", justifyContent: "center" },
    error: { fontFamily: brandFonts.body600, fontSize: 13, color: "#C0392B" },
    leave: { alignSelf: "center", paddingVertical: 14, marginTop: 8 },
    leaveTxt: { fontFamily: brandFonts.body600, fontSize: 14, color: "#C0392B", textDecorationLine: "underline" },
  });
