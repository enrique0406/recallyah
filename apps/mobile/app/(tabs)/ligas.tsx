import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AppState,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { Flame } from "lucide-react-native";
import { ApiError } from "@recallyah/api-client";
import { Button, TextField } from "../../src/components";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { dialogError, dialogInfo } from "../../src/shell/dialog";
import { useAuth } from "../../src/auth/AuthContext";
import { useLigaStatus } from "../../src/features/ligas/useLigaStatus";
import { useSyncRecoveredTime } from "../../src/features/ligas/useSyncRecoveredTime";
import { useCrearLigaPrivada } from "../../src/features/ligas/useCrearLigaPrivada";
import { useUnirseLigaPrivada } from "../../src/features/ligas/useUnirseLigaPrivada";
import {
  formatRecoveredSeconds,
  parseInviteInput,
  splitRecoveredTime,
} from "../../src/features/ligas/formatTime";
import type { LigaBoard, LigaRanked } from "../../src/features/ligas/api";

type TabKey = "global" | "amigos";
type Tr = ReturnType<typeof useTranslation>["t"];

const INK = "#2a1220";
const INK_SOFT = "#6b4a56";
const NAVY = "#22334a";
const NAVY_SOFT = "rgba(34, 51, 74, 0.10)";
const CREAM = "#faf0dd";
const CARD = "#fffbf3";
const STREAK = "#f59e42";
const STREAK_SOFT = "rgba(245, 158, 66, 0.16)";
const LIP = "rgba(42, 18, 32, 0.18)";
const LINE = "rgba(42, 18, 32, 0.12)";

export default function LigasScreen() {
  const t = useTheme();
  const { t: tr, i18n } = useTranslation();
  const { user } = useAuth();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { status, isLoading, isError, refetch } = useLigaStatus();
  const { sync } = useSyncRecoveredTime();
  const { crear, isPending: creating } = useCrearLigaPrivada();
  const { unirse, isPending: joining } = useUnirseLigaPrivada();
  const [tab, setTab] = useState<TabKey>("global");
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const syncing = useRef(false);

  const pullSync = useCallback(() => {
    if (syncing.current) return;
    syncing.current = true;
    sync();
    setTimeout(() => {
      syncing.current = false;
    }, 1500);
  }, [sync]);

  useFocusEffect(
    useCallback(() => {
      pullSync();
    }, [pullSync]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") pullSync();
    });
    return () => sub.remove();
  }, [pullSync]);

  const privateBoard = status?.privates[0] ?? null;
  const createdAGroup =
    !!user &&
    (status?.privates.some((b) => b.group.createdByUserId === user.id) ?? false);

  async function shareCode(code: string | null | undefined) {
    const invite = code?.trim();
    if (!invite) {
      dialogInfo(tr("tabs.ligas.invitarFila"), tr("tabs.ligas.sinCodigo"));
      return;
    }
    try {
      await Share.share({ message: tr("tabs.ligas.shareMsg", { code: invite }) });
    } catch (e) {
      dialogError(
        tr("common.ups"),
        e instanceof Error ? e.message : tr("tabs.ligas.errorAccion"),
      );
    }
  }

  async function onCrear() {
    const name = nombre.trim();
    if (!name) return;
    try {
      const out = await crear(name);
      setNombre("");
      const code = out.inviteCode ?? out.group.inviteCode ?? "";
      dialogInfo(tr("tabs.ligas.creadaTitulo"), tr("tabs.ligas.creadaMensaje", { code }));
    } catch (e) {
      dialogError(tr("common.ups"), e instanceof ApiError ? e.message : tr("tabs.ligas.errorAccion"));
    }
  }

  async function onUnirse() {
    const parsed = parseInviteInput(codigo);
    if (!parsed) {
      dialogError(tr("common.ups"), tr("tabs.ligas.codigoInvalido"));
      return;
    }
    try {
      const out = await unirse(parsed);
      setCodigo("");
      dialogInfo(
        tr("tabs.ligas.unidoTitulo"),
        out.alreadyMember ? tr("tabs.ligas.yaMiembro") : tr("tabs.ligas.unidoMensaje"),
      );
    } catch (e) {
      dialogError(tr("common.ups"), e instanceof ApiError ? e.message : tr("tabs.ligas.errorAccion"));
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{tr("tabs.tabbar.ligas")}</Text>
        <View style={styles.switch} accessibilityRole="tablist">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === "global" }}
            style={[styles.switchTab, tab === "global" && styles.switchOn]}
            onPress={() => setTab("global")}
          >
            <Text style={[styles.switchLabel, tab === "global" && styles.switchLabelOn]}>
              {tr("tabs.ligas.tabGlobal")}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === "amigos" }}
            style={[styles.switchTab, tab === "amigos" && styles.switchOn]}
            onPress={() => setTab("amigos")}
          >
            <Text style={[styles.switchLabel, tab === "amigos" && styles.switchLabelOn]}>
              {tr("tabs.ligas.tabAmigos")}
            </Text>
          </Pressable>
        </View>
      </View>

      {isError ? (
        <View style={styles.center}>
          <Text style={styles.stateLead}>{tr("tabs.ligas.errorCarga")}</Text>
          <View style={styles.retry}>
            <Button title={tr("common.reintentar")} variant="ghost" onPress={refetch} />
          </View>
        </View>
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isLoading && !status ? (
            <View style={styles.card}>
              <Text style={styles.muted}>{tr("common.cargando")}</Text>
            </View>
          ) : tab === "global" ? (
            <GlobalTab
              board={status?.global ?? null}
              styles={styles}
              tr={tr}
              lang={i18n.language}
            />
          ) : (
            <AmigosTab
              board={privateBoard}
              showCreate={!createdAGroup && !privateBoard}
              nombre={nombre}
              setNombre={setNombre}
              codigo={codigo}
              setCodigo={setCodigo}
              creating={creating}
              joining={joining}
              onCrear={() => void onCrear()}
              onUnirse={() => void onUnirse()}
              onShare={(code) => void shareCode(code)}
              styles={styles}
              tr={tr}
            />
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function GlobalTab({
  board,
  styles,
  tr,
  lang,
}: {
  board: LigaBoard | null;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
  lang: string;
}) {
  if (!board) {
    return (
      <View style={styles.card}>
        <Text style={styles.muted}>{tr("tabs.ligas.sinLiga")}</Text>
      </View>
    );
  }
  const title = formatLeagueName(board.league?.name, tr("tabs.ligas.ligaGlobal"));
  const seconds = board.me?.recoveredSeconds ?? 0;
  const rows = rankingOf(board);
  return (
    <>
      <LeagueStatsCard
        title={title}
        seconds={seconds}
        badge={
          board.me?.rank != null ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {tr("tabs.ligas.lugar", { place: formatPlace(board.me.rank, lang) })}
              </Text>
            </View>
          ) : null
        }
        multiplier={formatMultiplier(board.league?.tier)}
        styles={styles}
        tr={tr}
      />
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>{tr("tabs.ligas.ranking")}</Text>
        {rows.length === 0 ? (
          <Text style={styles.muted}>{tr("tabs.ligas.sinRanking")}</Text>
        ) : (
          rows.map((row) => (
            <RankRow
              key={row.participantId}
              row={row}
              displayRank={row.rank}
              isMe={row.participantId === board.me?.participantId}
              medals
              styles={styles}
              tr={tr}
            />
          ))
        )}
      </View>
    </>
  );
}

function AmigosTab({
  board,
  showCreate,
  nombre,
  setNombre,
  codigo,
  setCodigo,
  creating,
  joining,
  onCrear,
  onUnirse,
  onShare,
  styles,
  tr,
}: {
  board: LigaBoard | null;
  showCreate: boolean;
  nombre: string;
  setNombre: (v: string) => void;
  codigo: string;
  setCodigo: (v: string) => void;
  creating: boolean;
  joining: boolean;
  onCrear: () => void;
  onUnirse: () => void;
  onShare: (code: string | null | undefined) => void;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
}) {
  if (board) {
    const title = board.group.name ?? tr("tabs.ligas.privada");
    const seconds = board.me?.recoveredSeconds ?? 0;
    const rows = friendsList(board);
    return (
      <>
        <LeagueStatsCard
          title={title}
          seconds={seconds}
          badge={
            <Pressable
              onPress={() => onShare(board.group.inviteCode)}
              style={styles.inviteChip}
            >
              <Text style={styles.inviteChipText}>{tr("tabs.ligas.invitar")}</Text>
            </Pressable>
          }
          styles={styles}
          tr={tr}
        />
        <View style={styles.card}>
          {rows.length === 0 ? (
            <Text style={styles.muted}>{tr("tabs.ligas.sinRanking")}</Text>
          ) : (
            rows.map((row, i) => (
              <RankRow
                key={row.participantId}
                row={row}
                displayRank={i + 1}
                isMe={row.participantId === board.me?.participantId}
                medals={false}
                styles={styles}
                tr={tr}
              />
            ))
          )}
        </View>
      </>
    );
  }

  return (
    <>
      <LeagueStatsCard title={tr("tabs.ligas.privada")} seconds={0} styles={styles} tr={tr} />
      {showCreate ? (
        <View style={styles.card}>
          <TextField
            label={tr("tabs.ligas.nombre")}
            value={nombre}
            onChangeText={setNombre}
            maxLength={40}
            autoCapitalize="sentences"
          />
          <Button
            title={tr("tabs.ligas.crear")}
            onPress={onCrear}
            loading={creating}
            disabled={!nombre.trim()}
          />
        </View>
      ) : null}
      <View style={styles.card}>
        <Text style={styles.friendsLead}>{tr("tabs.ligas.compiteAmigos")}</Text>
        <View style={styles.inviteRow}>
          <Text style={styles.inviteRowLabel}>{tr("tabs.ligas.invitarFila")}</Text>
          <Pressable style={styles.shareBtn} onPress={() => onShare(null)}>
            <Text style={styles.shareBtnText}>{tr("tabs.ligas.compartir")}</Text>
          </Pressable>
        </View>
        <View style={styles.orRow}>
          <View style={styles.orLine} />
          <Text style={styles.orText}>{tr("tabs.ligas.o")}</Text>
          <View style={styles.orLine} />
        </View>
        <TextField
          label={tr("tabs.ligas.codigo")}
          value={codigo}
          onChangeText={setCodigo}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button
          title={tr("tabs.ligas.unirse")}
          onPress={onUnirse}
          loading={joining}
          disabled={!codigo.trim()}
        />
      </View>
    </>
  );
}

function LeagueStatsCard({
  title,
  seconds,
  badge,
  multiplier,
  styles,
  tr,
}: {
  title: string;
  seconds: number;
        badge?: ReactNode;
  multiplier?: string;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
}) {
  const parts = splitRecoveredTime(seconds);
  const bars: { key: string; label: string; value: string; fill: number }[] = [
    { key: "d", label: tr("tabs.ligas.dias"), value: String(parts.days), fill: 1 },
    {
      key: "h",
      label: tr("tabs.ligas.horas"),
      value: String(parts.hours),
      fill: parts.hours / 24,
    },
    {
      key: "m",
      label: tr("tabs.ligas.minutos"),
      value: String(parts.minutes),
      fill: parts.minutes / 60,
    },
    {
      key: "s",
      label: tr("tabs.ligas.segundos"),
      value: String(parts.seconds),
      fill: parts.seconds / 60,
    },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.leagueName}>{title}</Text>
        {badge}
      </View>
      <View style={styles.bars}>
        {bars.map((bar) => (
          <View key={bar.key} style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${Math.max(0, Math.min(1, bar.fill)) * 100}%` }]} />
            <View style={styles.barContent}>
              <Text style={styles.barLabel}>{bar.label.toUpperCase()}</Text>
              <Text style={styles.barValue}>{bar.value}</Text>
            </View>
          </View>
        ))}
      </View>
      {multiplier ? (
        <View style={styles.mult}>
          <Flame size={14} color={STREAK} strokeWidth={2.4} />
          <Text style={styles.multText}>{multiplier}</Text>
        </View>
      ) : null}
    </View>
  );
}

function RankRow({
  row,
  displayRank,
  isMe,
  medals,
  styles,
  tr,
}: {
  row: LigaRanked;
  displayRank: number;
  isMe: boolean;
  medals: boolean;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
}) {
  const label = isMe
    ? tr("tabs.ligas.vos")
    : row.isBot
      ? tr("tabs.ligas.rival")
      : tr("tabs.ligas.participante");
  const medal = medals ? MEDALS[displayRank] : undefined;
  return (
    <View style={[styles.rankRow, isMe && styles.rankRowMe]}>
      {medal ? (
        <Text style={styles.medal}>{medal}</Text>
      ) : (
        <>
          <Text style={styles.rankNum}>{displayRank}</Text>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{label.slice(0, 1).toUpperCase()}</Text>
          </View>
        </>
      )}
      <View style={styles.who}>
        <Text style={styles.rankName} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.rankTime}>{formatRecoveredSeconds(row.recoveredSeconds, tr)}</Text>
      </View>
    </View>
  );
}

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

function rankingOf(board: LigaBoard): LigaRanked[] {
  const nearby = board.nearby;
  const me = board.me;
  if (!me) return [...nearby].sort((a, b) => a.rank - b.rank);
  if (nearby.some((r) => r.participantId === me.participantId)) {
    return [...nearby].sort((a, b) => a.rank - b.rank);
  }
  return [...nearby, me].sort((a, b) => a.rank - b.rank);
}

function friendsList(board: LigaBoard): LigaRanked[] {
  const me = board.me;
  const list = me
    ? nearbyIncludesMe(board)
      ? [...board.nearby]
      : [...board.nearby, me]
    : [...board.nearby];
  return list.sort((a, b) => {
    if (b.recoveredSeconds !== a.recoveredSeconds) return b.recoveredSeconds - a.recoveredSeconds;
    return a.participantId.localeCompare(b.participantId);
  });
}

function nearbyIncludesMe(board: LigaBoard): boolean {
  return !!board.me && board.nearby.some((r) => r.participantId === board.me?.participantId);
}

function formatLeagueName(name: string | null | undefined, fallback: string): string {
  if (!name) return fallback;
  return /^liga\b/i.test(name) ? name : `Liga ${name}`;
}

function formatMultiplier(tier: number | undefined): string {
  const n = 1 + ((tier ?? 2) - 1) * 0.1;
  return `x${n.toFixed(1)}`;
}

function formatPlace(rank: number, lang: string): string {
  if (lang.startsWith("en")) {
    const v = rank % 100;
    const suf = ["th", "st", "nd", "rd"] as const;
    const tail = suf[(v - 20) % 10] || suf[v] || suf[0];
    return `${rank}${tail}`;
  }
  return `${rank}.º`;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: CREAM, paddingBottom: TAB_BAR_CLEARANCE },
    flex: { flex: 1 },
    header: {
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.sm,
      paddingBottom: t.spacing.md,
      gap: 12,
    },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: INK,
      letterSpacing: -0.4,
    },
    switch: {
      flexDirection: "row",
      backgroundColor: "#efe3cf",
      borderRadius: t.radius.pill,
      padding: 4,
      borderWidth: 1.5,
      borderColor: LINE,
    },
    switchTab: {
      flex: 1,
      height: 40,
      borderRadius: t.radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    switchOn: { backgroundColor: NAVY },
    switchLabel: {
      fontSize: 15,
      fontFamily: brandFonts.h700,
      color: INK_SOFT,
    },
    switchLabelOn: { color: "#ffffff" },
    list: { paddingHorizontal: t.spacing.lg, gap: t.spacing.md, paddingBottom: 32 },
    card: {
      gap: 12,
      backgroundColor: CARD,
      borderWidth: 1.5,
      borderColor: LINE,
      borderBottomWidth: 4,
      borderBottomColor: LIP,
      borderRadius: 16,
      padding: 16,
      shadowColor: INK,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 0,
    },
    cardHead: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
    },
    leagueName: {
      flex: 1,
      fontSize: 22,
      fontFamily: brandFonts.h800,
      color: INK,
      letterSpacing: -0.3,
    },
    badge: {
      backgroundColor: NAVY_SOFT,
      borderRadius: t.radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    badgeText: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: NAVY,
    },
    inviteChip: {
      backgroundColor: NAVY,
      borderRadius: t.radius.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    inviteChipText: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: "#ffffff",
    },
    bars: { gap: 8 },
    barTrack: {
      height: 20,
      borderRadius: 10,
      backgroundColor: CREAM,
      borderWidth: 1.5,
      borderColor: LINE,
      overflow: "hidden",
      justifyContent: "center",
    },
    barFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: "rgba(34, 51, 74, 0.28)",
    },
    barContent: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 10,
    },
    barLabel: {
      fontSize: 10,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.6,
      color: INK_SOFT,
    },
    barValue: {
      fontSize: 12,
      fontFamily: brandFonts.h800,
      color: NAVY,
    },
    mult: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: STREAK_SOFT,
      borderRadius: t.radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    multText: {
      fontSize: 13,
      fontFamily: brandFonts.h800,
      color: STREAK,
    },
    sectionLabel: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: INK_SOFT,
    },
    friendsLead: {
      fontSize: 16,
      fontFamily: brandFonts.h700,
      color: INK,
    },
    inviteRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    inviteRowLabel: {
      flex: 1,
      fontSize: 15,
      fontFamily: brandFonts.body600,
      color: INK,
    },
    shareBtn: {
      backgroundColor: NAVY,
      borderRadius: t.radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    shareBtnText: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: "#ffffff",
    },
    orRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: LINE },
    orText: {
      fontSize: 12,
      fontFamily: brandFonts.body600,
      color: INK_SOFT,
      textTransform: "lowercase",
    },
    muted: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: INK_SOFT,
    },
    rankRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 8,
      paddingHorizontal: 8,
      borderRadius: 14,
    },
    rankRowMe: {
      backgroundColor: NAVY_SOFT,
      borderWidth: 1.5,
      borderColor: NAVY,
    },
    medal: { fontSize: 22, width: 36, textAlign: "center" },
    rankNum: {
      width: 22,
      fontSize: 15,
      fontFamily: brandFonts.h800,
      color: INK_SOFT,
      textAlign: "center",
    },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "#efe3cf",
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: NAVY,
    },
    who: { flex: 1, minWidth: 0 },
    rankName: {
      fontSize: 15,
      fontFamily: brandFonts.body700,
      color: INK,
    },
    rankTime: {
      fontSize: 12,
      fontFamily: brandFonts.body600,
      color: INK_SOFT,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.xxl,
      gap: t.spacing.lg,
    },
    stateLead: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h700,
      color: INK,
      textAlign: "center",
    },
    retry: { alignSelf: "stretch" },
  });
