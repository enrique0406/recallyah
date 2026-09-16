import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AppState,
  Image,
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
import { FlameIcon } from "../../src/components/FlameIcon";
import { MedalIcon } from "../../src/features/ligas/components/MedalIcon";
import { ApiError } from "@recallyah/api-client";
import { Button, TextField } from "../../src/components";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { dialogError, dialogInfo } from "../../src/shell/dialog";
import { useAuth } from "../../src/auth/AuthContext";
import { useLigaStatus } from "../../src/features/ligas/useLigaStatus";
import { useSyncRecoveredTime } from "../../src/features/ligas/useSyncRecoveredTime";
import { usePromptUsageAccess } from "../../src/features/ligas/useUsageAccess";
import { useCrearLigaPrivada } from "../../src/features/ligas/useCrearLigaPrivada";
import { useUnirseLigaPrivada } from "../../src/features/ligas/useUnirseLigaPrivada";
import {
  formatRecoveredSeconds,
  parseInviteInput,
  splitRecoveredTime,
} from "../../src/features/ligas/formatTime";
import type { LigaBoard, LigaRanked, LigaStatus } from "../../src/features/ligas/api";
import { PREVIEW_GLOBAL, PREVIEW_LIFETIME_SECONDS } from "../../src/features/ligas/preview";
import { globalPodiumTable } from "../../src/features/ligas/rewards";
import { tierIcon } from "../../src/features/ligas/tierIcon";
import { isNameAllowed } from "../../src/features/ligas/nameFilter";

const GECKCOIN = require("../../assets/coins/geckcoin.png");
const GCOIN = require("../../assets/coins/gcoin.png");

type TabKey = "global" | "amigos";
type Tr = ReturnType<typeof useTranslation>["t"];

export default function LigasScreen() {
  const t = useTheme();
  const { t: tr, i18n } = useTranslation();
  const { user } = useAuth();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { status, isError, refetch } = useLigaStatus();
  const { sync } = useSyncRecoveredTime();
  const usageAccess = usePromptUsageAccess();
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

  // El diseño no espera al API: si todavía no hay respuesta (o falló), se
  // muestra el tablero de muestra. Cuando /ligas/me llega, reemplaza esto.
  const globalBoard = status?.global ?? PREVIEW_GLOBAL;
  // Amigos NO usa tablero de muestra: si no tenés una liga privada de verdad, se
  // muestra el flujo real de crear/unirse (con su nombre), no una liga inventada
  // como "Los de siempre" —que confundía, porque parecía una liga ya creada—.
  const privateBoard = status?.privates[0] ?? null;
  const lifetime = lifetimeSeconds(status);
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
    // El usuario puede inventar el nombre, pero no uno indebido (sexual/insulto).
    // El backend valida igual; esto evita el round-trip y da feedback al toque.
    if (!isNameAllowed(name)) {
      dialogError(tr("common.ups"), tr("tabs.ligas.nombreIndebido"));
      return;
    }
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

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isError && !status ? (
          <Pressable style={styles.retryBanner} onPress={refetch}>
            <Text style={styles.retryBannerText}>{tr("tabs.ligas.errorCarga")}</Text>
          </Pressable>
        ) : null}
        {usageAccess.needsPermission ? (
          <Pressable
            style={styles.retryBanner}
            onPress={() => void usageAccess.openSettings()}
            accessibilityRole="button"
          >
            <Text style={styles.retryBannerText}>{tr("tabs.ligas.usoPantalla.banner")}</Text>
          </Pressable>
        ) : null}
        {tab === "global" ? (
          <GlobalTab
            board={globalBoard}
            lifetime={lifetime}
            styles={styles}
            tr={tr}
            lang={i18n.language}
          />
        ) : (
          <AmigosTab
            board={privateBoard}
            lifetime={lifetime}
            showCreate={!createdAGroup}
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
    </SafeAreaView>
  );
}

function GlobalTab({
  board,
  lifetime,
  styles,
  tr,
  lang,
}: {
  board: LigaBoard | null;
  lifetime: number;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
  lang: string;
}) {
  if (!board) {
    return (
      <>
        <LeagueStatsCard
          title={tr("tabs.ligas.tiempoSalvado")}
          seconds={lifetime}
          styles={styles}
          tr={tr}
        />
        <View style={styles.card}>
          <Text style={styles.muted}>{tr("tabs.ligas.sinLiga")}</Text>
        </View>
      </>
    );
  }
  const title = formatLeagueName(board.league, tr);
  const rows = rankingOf(board);
  return (
    <>
      <LeagueStatsCard
        title={tr("tabs.ligas.tiempoSalvado")}
        seconds={lifetime}
        badge={
          board.me?.rank != null ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {tr("tabs.ligas.lugar", { place: formatPlace(board.me.rank, lang) })}
              </Text>
            </View>
          ) : null
        }
        tier={board.league?.tier ?? null}
        leagueName={title}
        styles={styles}
        tr={tr}
      />
      <PayoutsCard board={board} styles={styles} lang={lang} />
      <RankingCard
        rows={rows}
        meId={board.me?.participantId}
        multiplier={board.league?.tier != null ? formatMultiplier(board.league.tier) : undefined}
        styles={styles}
        tr={tr}
      />
    </>
  );
}

function AmigosTab({
  board,
  lifetime,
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
  lifetime: number;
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
    const rows = rankingOf(board);
    return (
      <>
        <LeagueStatsCard
          title={tr("tabs.ligas.tiempoSalvado")}
          seconds={lifetime}
          leagueName={title}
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
        <RankingCard
          rows={rows}
          meId={board.me?.participantId}
          styles={styles}
          tr={tr}
        />
      </>
    );
  }

  return (
    <>
      <LeagueStatsCard
        title={tr("tabs.ligas.tiempoSalvado")}
        seconds={lifetime}
        styles={styles}
        tr={tr}
      />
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

function PayoutsCard({
  board,
  styles,
  lang,
}: {
  board: LigaBoard;
  styles: ReturnType<typeof makeStyles>;
  lang: string;
}) {
  const payouts =
    board.payouts && board.payouts.length > 0
      ? board.payouts
      : board.league
        ? globalPodiumTable(board.league.tier)
        : [];
  if (payouts.length === 0) return null;
  return (
    <View style={styles.payoutCard}>
      {payouts.map((p) => (
        <View key={p.place} style={styles.payoutCol}>
          <MedalIcon position={p.place} size={28} />
          <Text style={styles.payoutPlace}>{formatPlace(p.place, lang)}</Text>
          <View style={styles.payoutCoinRow}>
            <Image source={GECKCOIN} style={styles.payoutCoin} />
            <Text style={styles.payoutAmt}>{p.geckcoin}</Text>
          </View>
          {p.gcoin > 0 ? (
            <View style={styles.payoutCoinRow}>
              <Image source={GCOIN} style={styles.payoutCoin} />
              <Text style={styles.payoutAmt}>{p.gcoin}</Text>
            </View>
          ) : (
            <View style={styles.payoutCoinRow} />
          )}
        </View>
      ))}
    </View>
  );
}

function RankingCard({
  rows,
  meId,
  multiplier,
  styles,
  tr,
}: {
  rows: LigaRanked[];
  meId?: string;
  multiplier?: string;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.rankHead}>
        <Text style={styles.sectionLabel}>{tr("tabs.ligas.ranking")}</Text>
        {multiplier ? (
          <View style={styles.mult}>
            <FlameIcon size={14} />
            <Text style={styles.multText}>{multiplier}</Text>
          </View>
        ) : null}
      </View>
      {rows.length === 0 ? (
        <Text style={styles.muted}>{tr("tabs.ligas.sinRanking")}</Text>
      ) : (
        <ScrollView
          nestedScrollEnabled
          style={styles.rankScroll}
          contentContainerStyle={styles.rankScrollContent}
          showsVerticalScrollIndicator
          persistentScrollbar
        >
          {rows.map((row) => (
            <RankRow
              key={row.participantId}
              row={row}
              displayRank={row.rank}
              isMe={row.participantId === meId}
              medals
              styles={styles}
              tr={tr}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function LeagueStatsCard({
  title,
  seconds,
  badge,
  leagueName,
  tier,
  styles,
  tr,
}: {
  title: string;
  seconds: number;
  badge?: ReactNode;
  leagueName?: string;
  tier?: number | null;
  styles: ReturnType<typeof makeStyles>;
  tr: Tr;
}) {
  const parts = splitRecoveredTime(seconds);
  const bars: { key: string; label: string; value: string; fill: number }[] = [
    { key: "d", label: tr("tabs.ligas.dias"), value: String(parts.days), fill: parts.days ? 1 : 0 },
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
        {tier != null ? (
          <Image source={tierIcon(tier)} style={styles.tierIcon} resizeMode="contain" />
        ) : null}
        <View style={styles.cardTitles}>
          <Text style={styles.sectionLabel}>{title}</Text>
          {leagueName ? <Text style={styles.leagueName}>{leagueName}</Text> : null}
        </View>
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
      <Text style={styles.salvadoFrase}>
        {tr("tabs.ligas.salvadoFrase", {
          days: parts.days,
          hours: parts.hours,
          minutes: parts.minutes,
          seconds: parts.seconds,
        })}
      </Text>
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
  const named = row.displayName?.trim();
  const label = isMe ? tr("tabs.ligas.vos") : named ? named : tr("tabs.ligas.participante");
  const podium =
    medals && (displayRank === 1 || displayRank === 2 || displayRank === 3)
      ? displayRank
      : undefined;
  return (
    <View style={[styles.rankRow, isMe && styles.rankRowMe]}>
      {podium ? (
        <View style={styles.medal}>
          <MedalIcon position={podium} size={36} />
        </View>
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

function rankingOf(board: LigaBoard): LigaRanked[] {
  const rows = board.ranking && board.ranking.length > 0 ? board.ranking : board.nearby;
  const me = board.me;
  const list = [...rows];
  if (me && !list.some((r) => r.participantId === me.participantId)) list.push(me);
  return list.sort((a, b) => a.rank - b.rank);
}

function lifetimeSeconds(status: LigaStatus | undefined): number {
  if (!status) return PREVIEW_LIFETIME_SECONDS;
  const boards = [status.global, ...status.privates].filter(Boolean) as LigaBoard[];
  const fromMe = Math.max(0, ...boards.map((b) => b.me?.recoveredSeconds ?? 0));
  const saved = status.lifetimeRecoveredSeconds;
  if (typeof saved === "number" && saved > 0) return saved;
  return fromMe;
}

const LEAGUE_TIER_SLUGS = ["bronce", "plata", "oro", "diamante", "maestro"] as const;

const LEAGUE_NAME_SLUGS: Record<string, (typeof LEAGUE_TIER_SLUGS)[number]> = {
  bronce: "bronce",
  bronze: "bronce",
  plata: "plata",
  silver: "plata",
  oro: "oro",
  gold: "oro",
  diamante: "diamante",
  diamond: "diamante",
  maestro: "maestro",
  master: "maestro",
};

function leagueNameSlug(name: string): (typeof LEAGUE_TIER_SLUGS)[number] | null {
  const n = name
    .trim()
    .toLowerCase()
    .replace(/^liga\s+/, "")
    .replace(/\s+league$/, "");
  return LEAGUE_NAME_SLUGS[n] ?? null;
}

function formatLeagueName(
  league: { name?: string | null; tier?: number | null } | null | undefined,
  tr: Tr,
): string {
  const fallback = tr("tabs.ligas.ligaGlobal");
  if (!league) return fallback;
  const fromTier =
    league.tier != null && league.tier >= 1 && league.tier <= 5
      ? LEAGUE_TIER_SLUGS[league.tier - 1]
      : null;
  const fromName = league.name ? leagueNameSlug(league.name) : null;
  const slug = fromTier ?? fromName;
  if (slug) return tr(`tabs.ligas.tiers.${slug}`);
  return league.name?.trim() || fallback;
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
    safe: { flex: 1, backgroundColor: t.colors.bg, paddingBottom: TAB_BAR_CLEARANCE },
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
      color: t.colors.text,
      letterSpacing: -0.4,
    },
    switch: {
      flexDirection: "row",
      backgroundColor: t.colors.surface2,
      borderRadius: t.radius.pill,
      padding: 4,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
    switchTab: {
      flex: 1,
      height: 40,
      borderRadius: t.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      // Labio inferior reservado (transparente): al activarse se pinta con el
      // acento profundo y da la mini sombra "sticker" del resto de botones, sin
      // mover la altura (RN es border-box: el borde ya cuenta dentro de los 40).
      borderBottomWidth: 3,
      borderBottomColor: "transparent",
    },
    switchOn: {
      backgroundColor: t.colors.accent,
      borderBottomColor: t.colors.accentDeep,
    },
    switchLabel: {
      fontSize: 15,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
    },
    switchLabelOn: { color: t.colors.onAccent },
    list: { paddingHorizontal: t.spacing.lg, gap: t.spacing.md, paddingBottom: 32 },
    card: {
      gap: 12,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.cardLip,
      borderRadius: 16,
      padding: 16,
      shadowColor: t.colors.text,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 0,
      elevation: 0,
    },
    cardHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    cardTitles: { flex: 1, minWidth: 0, gap: 2 },
    tierIcon: { width: 46, height: 46 },
    leagueName: {
      fontSize: 20,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: -0.3,
    },
    rankHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    rankScroll: { height: 340 },
    rankScrollContent: { gap: 2, paddingBottom: 8 },
    badge: {
      backgroundColor: t.colors.accentSoft,
      borderRadius: t.radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    badgeText: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.accentText,
    },
    inviteChip: {
      backgroundColor: t.colors.accent,
      borderRadius: t.radius.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    inviteChipText: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: t.colors.onAccent,
    },
    bars: { gap: 8 },
    barTrack: {
      height: 20,
      borderRadius: 10,
      backgroundColor: t.colors.bg,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      overflow: "hidden",
      justifyContent: "center",
    },
    barFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: t.colors.accentSoft,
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
      color: t.colors.textSoft,
    },
    barValue: {
      fontSize: 12,
      fontFamily: brandFonts.h800,
      color: t.colors.accentText,
    },
    mult: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.colors.streakSoft,
      borderRadius: t.radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    multText: {
      fontSize: 13,
      fontFamily: brandFonts.h800,
      color: t.colors.streak,
    },
    sectionLabel: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: t.colors.textSoft,
    },
    salvadoFrase: {
      marginTop: 4,
      fontSize: 15,
      lineHeight: 21,
      fontFamily: brandFonts.body600,
      color: t.colors.text,
    },
    payoutCard: {
      flexDirection: "row",
      alignItems: "stretch",
      gap: 6,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.cardLip,
      borderRadius: 16,
      paddingVertical: 10,
      paddingHorizontal: 8,
    },
    payoutCol: {
      flex: 1,
      alignItems: "center",
      gap: 4,
    },
    payoutPlace: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
    },
    payoutCoinRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      minHeight: 18,
    },
    payoutCoin: { width: 16, height: 16 },
    payoutAmt: {
      fontSize: 13,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
    },
    friendsLead: {
      fontSize: 16,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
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
      color: t.colors.text,
    },
    shareBtn: {
      backgroundColor: t.colors.accent,
      borderRadius: t.radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    shareBtnText: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: t.colors.onAccent,
    },
    orRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: t.colors.border },
    orText: {
      fontSize: 12,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
      textTransform: "lowercase",
    },
    muted: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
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
      backgroundColor: t.colors.accentSoft,
      borderWidth: 1.5,
      borderColor: t.colors.accent,
    },
    medal: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    rankNum: {
      width: 22,
      fontSize: 15,
      fontFamily: brandFonts.h800,
      color: t.colors.textSoft,
      textAlign: "center",
    },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      fontSize: 13,
      fontFamily: brandFonts.h700,
      color: t.colors.accentText,
    },
    who: { flex: 1, minWidth: 0 },
    rankName: {
      fontSize: 15,
      fontFamily: brandFonts.body700,
      color: t.colors.text,
    },
    rankTime: {
      fontSize: 12,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
    retryBanner: {
      backgroundColor: t.colors.accentSoft,
      borderRadius: t.radius.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    retryBannerText: {
      fontSize: 13,
      fontFamily: brandFonts.body600,
      color: t.colors.accentText,
      textAlign: "center",
    },
  });
