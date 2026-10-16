import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronRight, Plus, Share2 } from "lucide-react-native";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { CardModal, ModalButton, ModalPill, ModalText, ModalTitle } from "../../src/shell/CardModal";
import { useAuth } from "../../src/auth/AuthContext";
import { MedalIcon } from "../../src/features/ligas/components/MedalIcon";
import { ShinyTier } from "../../src/features/ligas/ShinyTier";
import { LIGA_STATUS_KEY, fetchLigaStatus, type LigaBoard, type LigaRanked } from "../../src/features/ligas/api";
import { RETOS_KEY, addLeagueFriend, answerInvite, estadoReto, fetchRetos, joinReto, retoError, type Reto } from "../../src/features/ligas/retos";
import { AVATARS, avatarImg, fetchFriend } from "../../src/features/friends/api";
import { playFx, tic } from "../../src/lib/sound";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const CHEST_IMG = require("../../assets/cofre/cofre-cerrado.png");

// Ligas (spec Parte 5 + decisiones de Oscar del 15 oct), estilo Duolingo:
//  · Globales: 15 por grupo (personas + bots con nombre), se compite por XP de
//    lunes a domingo, sube/baja de rango, podio en cofres. Quien llega a mitad de
//    semana ve la cuenta regresiva. Tocar a alguien abre su perfil y se lo puede
//    agregar como amigo.
//  · Amigos: retos con apuesta (crear, unirse con código, invitaciones).
// Ligas y retos van SIN sonido de fondo salvo ganar/perder (Oscar).

type Tab = "global" | "amigos";

export default function LigasScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [tab, setTab] = useState<Tab>("global");

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <Text style={styles.title}>{tr("tabs.tabbar.ligas")}</Text>
      <View style={styles.tabs}>
        {(["global", "amigos"] as const).map((k) => (
          <Pressable key={k} onPress={() => { tic(); setTab(k); }} style={[styles.tab, tab === k && styles.tabOn]} accessibilityRole="tab">
            <Text style={[styles.tabTxt, tab === k && styles.tabTxtOn]}>{tr(`liga.${k}`)}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {tab === "global" ? <GlobalTab styles={styles} /> : <AmigosTab styles={styles} />}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Globales ────────────────────────────────────────────────────────────────

function GlobalTab({ styles }: { styles: Styles }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: LIGA_STATUS_KEY, queryFn: fetchLigaStatus, refetchInterval: 60_000 });
  const [perfil, setPerfil] = useState<LigaRanked | null>(null);

  if (isLoading || !data) return <ActivityIndicator color={t.colors.accent} style={{ marginTop: 40 }} />;

  const board = data.global;
  if (!board) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{tr("liga.empiezaEn", { tiempo: data.proximaLiga ? countdown(data.proximaLiga) : "—" })}</Text>
        <Text style={styles.muted}>{tr("liga.empiezaSub")}</Text>
      </View>
    );
  }

  const ranking = board.ranking ?? board.nearby;
  const n = ranking.length;
  const sube = board.league?.allowsPromotion ? 3 : 0;
  const baja = board.league?.allowsDemotion ? 3 : 0;

  return (
    <>
      <View style={styles.leagueHead}>
        <ShinyTier tier={board.league?.tier} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.leagueName}>{board.league?.name ?? ""}</Text>
          {board.season ? <Text style={styles.muted}>{tr("liga.terminaEn", { tiempo: countdown(board.season.endsAt) })}</Text> : null}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>{tr("liga.premios")}</Text>
        {([1, 2, 3] as const).map((place) => (
          <View key={place} style={styles.prizeRow}>
            <MedalIcon position={place} size={26} />
            <Text style={styles.prizeTxt}>{tr(`liga.premio${place}`)}</Text>
            <ChestDots place={place} />
          </View>
        ))}
      </View>

      <View style={styles.card}>
        {ranking.map((r, i) => {
          const yo = !!user && r.userId === user.id;
          return (
            <View key={r.participantId}>
              {sube && i === sube ? <ZoneLine label={tr("liga.sube")} color="#2F8F5B" styles={styles} up /> : null}
              {baja && i === n - baja ? <ZoneLine label={tr("liga.baja")} color="#C0392B" styles={styles} /> : null}
              <Pressable
                onPress={() => !yo && setPerfil(r)}
                style={({ pressed }) => [styles.row, yo && styles.rowMe, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
              >
                <View style={styles.rankBox}>
                  {r.rank <= 3 ? <MedalIcon position={r.rank as 1 | 2 | 3} size={26} /> : <Text style={styles.rankN}>{r.rank}</Text>}
                </View>
                <Image source={avatarImg(r.avatar ?? botAvatar(r.displayName))} style={styles.rowImg} />
                <Text style={[styles.rowName, yo && { fontFamily: brandFonts.h800 }]} numberOfLines={1}>
                  {r.displayName ?? (yo ? user?.name : null) ?? "—"}
                </Text>
                <Text style={styles.rowXp}>{tr("liga.xp", { n: r.xp })}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      {perfil ? <PerfilLiga row={perfil} onClose={() => setPerfil(null)} /> : null}
    </>
  );
}

// Los cofres del premio con su dibujo (Oscar): fondo azul = común, morado = épico.
function ChestDots({ place }: { place: 1 | 2 | 3 }) {
  const kinds = place === 1 ? ["morado", "morado"] : place === 2 ? ["morado"] : ["comun"];
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {kinds.map((k, i) => (
        <View
          key={i}
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            backgroundColor: k === "morado" ? "#5B2BA8" : "#3B8FE0",
            borderWidth: k === "morado" ? 2 : 0,
            borderColor: "#FFD166",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Image source={CHEST_IMG} style={{ width: 26, height: 26 }} resizeMode="contain" />
        </View>
      ))}
    </View>
  );
}

function ZoneLine({ label, color, styles, up }: { label: string; color: string; styles: Styles; up?: boolean }) {
  return (
    <View style={styles.zone}>
      <View style={[styles.zoneLine, { backgroundColor: color }]} />
      <Text style={[styles.zoneTxt, { color }]}>
        {up ? "▲ " : "▼ "}
        {label}
      </Text>
      <View style={[styles.zoneLine, { backgroundColor: color }]} />
    </View>
  );
}

/** Perfil de alguien de la liga: persona (con "Agregar amigo") o bot. */
function PerfilLiga({ row, onClose }: { row: LigaRanked; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const qc = useQueryClient();
  const persona = !!row.userId && !row.isBot;
  const { data } = useQuery({ queryKey: ["friend", row.userId], queryFn: () => fetchFriend(row.userId!), enabled: persona });
  const [agregado, setAgregado] = useState(false);
  const esAmigo = agregado || !!data?.esAmigo;

  const agregar = async () => {
    if (!row.userId) return;
    await addLeagueFriend(row.userId).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["friends"] });
    playFx("recibir");
    setAgregado(true);
  };

  return (
    <CardModal art={<Image source={avatarImg(row.avatar ?? botAvatar(row.displayName))} style={{ width: 84, height: 84, borderRadius: 42 }} />}>
      <ModalTitle>{row.displayName ?? "—"}</ModalTitle>
      {persona && data ? (
        <>
          <ModalText>
            {tr("amigos.racha")}: {data.racha} · {tr("amigos.xp")}: {data.xp}
          </ModalText>
          {data.liga ? <ModalPill>{data.liga}</ModalPill> : null}
          {esAmigo ? <ModalText>{tr("liga.yaAmigos")}</ModalText> : <ModalButton label={tr("liga.agregarAmigo")} onPress={() => void agregar()} />}
        </>
      ) : !persona ? (
        <ModalText>
          {tr("liga.jugadorLiga")} · {tr("liga.xp", { n: row.xp })}
        </ModalText>
      ) : (
        <ActivityIndicator />
      )}
      <Pressable onPress={onClose} hitSlop={10} style={{ paddingTop: 6 }}>
        <Text style={{ fontFamily: brandFonts.body600, color: "#8A7E8C" }}>{tr("racha.listo")}</Text>
      </Pressable>
    </CardModal>
  );
}

// ── Amigos (retos) ──────────────────────────────────────────────────────────

function AmigosTab({ styles }: { styles: Styles }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: RETOS_KEY, queryFn: fetchRetos, refetchInterval: 60_000 });
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const unirse = async () => {
    if (!codigo.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await joinReto(codigo.trim());
      setCodigo("");
      void qc.invalidateQueries({ queryKey: RETOS_KEY });
      router.push(`/reto/${r.id}` as unknown as Href);
    } catch (e) {
      setError(retoError(e, tr));
    } finally {
      setBusy(false);
    }
  };

  const responder = async (id: string, aceptar: boolean) => {
    try {
      await answerInvite(id, aceptar);
    } catch (e) {
      setError(retoError(e, tr));
    }
    void qc.invalidateQueries({ queryKey: RETOS_KEY });
  };

  return (
    <>
      {data?.invitaciones.map((inv) => (
        <View key={inv.id} style={[styles.card, styles.invite]}>
          <Text style={styles.cardTitle}>{tr("liga.invitacionDe", { nombre: inv.de?.name ?? "—", reto: inv.reto.name })}</Text>
          <Text style={styles.muted}>
            {tr(`liga.t_${inv.reto.type}`)} · {inv.reto.bet} {tr(`inventario.${inv.reto.currency}`)}
          </Text>
          <View style={styles.inviteBtns}>
            <Pressable onPress={() => void responder(inv.id, true)} style={[styles.btn, styles.btnGold]} accessibilityRole="button">
              <Text style={styles.btnTxt}>{tr("liga.aceptar")}</Text>
            </Pressable>
            <Pressable onPress={() => void responder(inv.id, false)} style={styles.btn} accessibilityRole="button">
              <Text style={[styles.btnTxt, { color: t.colors.text }]}>{tr("liga.rechazar")}</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <Pressable onPress={() => router.push("/reto/nuevo" as unknown as Href)} style={[styles.btn, styles.btnGold, styles.big]} accessibilityRole="button">
        <Plus size={20} color="#2B1D2E" />
        <Text style={styles.btnTxt}>{tr("liga.crear")}</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.section}>{tr("liga.unirme")}</Text>
        <View style={styles.joinRow}>
          <TextInput
            value={codigo}
            onChangeText={setCodigo}
            placeholder={tr("liga.codigo")}
            placeholderTextColor={t.colors.textFaint}
            autoCapitalize="characters"
            style={styles.input}
            onSubmitEditing={() => void unirse()}
          />
          <Pressable onPress={() => void unirse()} disabled={busy} style={[styles.btn, styles.btnGold]} accessibilityRole="button">
            {busy ? <ActivityIndicator color="#2B1D2E" /> : <Text style={styles.btnTxt}>{tr("liga.unirmeBtn")}</Text>}
          </Pressable>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      {isLoading ? (
        <ActivityIndicator color={t.colors.accent} />
      ) : data && data.retos.length === 0 ? (
        <Text style={[styles.muted, { textAlign: "center" }]}>{tr("liga.vacio")}</Text>
      ) : (
        data?.retos.map((r) => <RetoCard key={r.id} reto={r} styles={styles} />)
      )}
      <Text style={[styles.muted, { textAlign: "center", fontSize: 12 }]}>{tr("liga.reglas")}</Text>
    </>
  );
}

function RetoCard({ reto, styles }: { reto: Reto; styles: Styles }) {
  const { t: tr } = useTranslation();
  const t = useTheme();
  const router = useRouter();
  return (
    <Pressable onPress={() => router.push(`/reto/${reto.id}` as unknown as Href)} style={({ pressed }) => [styles.card, styles.retoRow, pressed && { opacity: 0.85 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {reto.name}
        </Text>
        <Text style={styles.muted}>
          {tr(`liga.t_${reto.type}`)} · {estadoReto(reto, tr)}
        </Text>
        <Text style={styles.muted}>{tr("liga.bote", { n: `${reto.bote} ${tr(`inventario.${reto.currency}`)}` })}</Text>
      </View>
      {/* Abierto = esperando jugadores: invitar directo desde la lista (Oscar, 16 oct). */}
      {reto.status === "open" ? (
        <Pressable
          onPress={() => void Share.share({ message: tr("liga.mensaje", { nombre: reto.name, code: reto.inviteCode }) })}
          style={styles.invitePill}
          hitSlop={6}
          accessibilityRole="button"
        >
          <Share2 size={15} color="#2B1D2E" />
          <Text style={styles.invitePillTxt}>{tr("liga.invitar")}</Text>
        </Pressable>
      ) : null}
      <ChevronRight size={20} color={t.colors.textFaint} />
    </Pressable>
  );
}

// ── Utilidades ─────────────────────────────────────────────────────────────

/** Los bots tienen "todo lo que tiene una persona": foto fija según su nombre. */
function botAvatar(name: string | null | undefined): string {
  const s = name ?? "";
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return AVATARS[h % AVATARS.length];
}

/** "2 d 5 h" / "5 h 12 min" hasta una fecha. */
function countdown(iso: string): string {
  const ms = Math.max(0, Date.parse(iso) - Date.now());
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return d > 0 ? `${d} d ${h} h` : `${h} h ${m} min`;
}

type Styles = ReturnType<typeof makeStyles>;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg, paddingBottom: TAB_BAR_CLEARANCE },
    title: { fontFamily: brandFonts.h800, fontSize: 30, color: t.colors.text, paddingHorizontal: 16, paddingTop: 8 },
    tabs: { flexDirection: "row", borderBottomWidth: 3, borderBottomColor: t.colors.border, marginHorizontal: 16, marginTop: 10 },
    tab: { flex: 1, alignItems: "center", paddingVertical: 10, marginBottom: -3, borderBottomWidth: 4, borderBottomColor: "transparent", borderRadius: 2 },
    tabOn: { borderBottomColor: t.colors.accent },
    tabTxt: { fontFamily: brandFonts.h800, fontSize: 14, letterSpacing: 1, textTransform: "uppercase", color: t.colors.textSoft },
    tabTxtOn: { color: t.colors.accent },
    body: { padding: 16, gap: 12, paddingBottom: 40 },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      padding: 12,
      gap: 6,
    },
    cardTitle: { fontFamily: brandFonts.h800, fontSize: 16, color: t.colors.text },
    muted: { fontFamily: brandFonts.body500, fontSize: 13, color: t.colors.textFaint },
    section: { fontFamily: brandFonts.h700, fontSize: 12, letterSpacing: 0.5, color: t.colors.textFaint, textTransform: "uppercase" },
    leagueHead: { flexDirection: "row", alignItems: "center", gap: 12 },
    tierImg: { width: 56, height: 56 },
    leagueName: { fontFamily: brandFonts.h800, fontSize: 22, color: t.colors.text },
    prizeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    prizeTxt: { flex: 1, fontFamily: brandFonts.body600, fontSize: 14, color: t.colors.text },
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 12 },
    rowMe: { backgroundColor: t.colors.surface2 },
    rankBox: { width: 30, alignItems: "center" },
    rankN: { fontFamily: brandFonts.h800, fontSize: 15, color: t.colors.textFaint },
    rowImg: { width: 36, height: 36, borderRadius: 18, backgroundColor: t.colors.surface2 },
    rowName: { flex: 1, fontFamily: brandFonts.h700, fontSize: 15, color: t.colors.text },
    rowXp: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.text },
    zone: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 4 },
    zoneLine: { flex: 1, height: 2, borderRadius: 1, opacity: 0.6 },
    zoneTxt: { fontFamily: brandFonts.h700, fontSize: 11 },
    invite: { borderColor: "#F2B705", borderWidth: 2 },
    inviteBtns: { flexDirection: "row", gap: 8, marginTop: 4 },
    btn: {
      flexDirection: "row",
      gap: 6,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: 999,
      borderWidth: 2,
      borderColor: t.colors.border,
    },
    btnGold: { backgroundColor: "#F2B705", borderColor: "#F2B705", borderBottomColor: "#C99400", borderBottomWidth: 4 },
    btnTxt: { fontFamily: brandFonts.h800, fontSize: 15, color: "#2B1D2E" },
    big: { paddingVertical: 16 },
    invitePill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#F2B705", borderRadius: 999, paddingVertical: 7, paddingHorizontal: 11, borderBottomWidth: 3, borderBottomColor: "#C99400" },
    invitePillTxt: { fontFamily: brandFonts.h800, fontSize: 12, color: "#2B1D2E" },
    joinRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    input: {
      flex: 1,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontFamily: brandFonts.h700,
      fontSize: 16,
      color: t.colors.text,
      backgroundColor: t.colors.bg,
    },
    error: { fontFamily: brandFonts.body600, fontSize: 13, color: "#C0392B" },
    retoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  });

