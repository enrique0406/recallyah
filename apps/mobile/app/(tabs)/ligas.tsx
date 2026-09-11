import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { ApiError } from "@recallyah/api-client";
import { Button, TextField } from "../../src/components";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { dialogError, dialogInfo } from "../../src/shell/dialog";
import { useLigaStatus } from "../../src/features/ligas/useLigaStatus";
import { useSyncRecoveredTime } from "../../src/features/ligas/useSyncRecoveredTime";
import { useCrearLigaPrivada } from "../../src/features/ligas/useCrearLigaPrivada";
import { useUnirseLigaPrivada } from "../../src/features/ligas/useUnirseLigaPrivada";
import { formatRecoveredSeconds } from "../../src/features/ligas/formatTime";
import { LeagueMark } from "../../src/features/ligas/LeagueMark";
import type { LigaBoard, LigaRanked } from "../../src/features/ligas/api";

export default function LigasScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { status, isLoading, isError, refetch } = useLigaStatus();
  const { sync } = useSyncRecoveredTime();
  const { crear, isPending: creating } = useCrearLigaPrivada();
  const { unirse, isPending: joining } = useUnirseLigaPrivada();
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

  const boards = useMemo(() => {
    if (!status) return [];
    return [...(status.global ? [status.global] : []), ...status.privates];
  }, [status]);

  async function onCrear() {
    const name = nombre.trim();
    if (!name) return;
    try {
      const out = await crear(name);
      setNombre("");
      dialogInfo(
        tr("tabs.ligas.creadaTitulo"),
        tr("tabs.ligas.creadaMensaje", { code: out.inviteCode ?? out.group.inviteCode ?? "" }),
      );
    } catch (e) {
      dialogError(tr("common.ups"), e instanceof ApiError ? e.message : tr("tabs.ligas.errorAccion"));
    }
  }

  async function onUnirse() {
    const code = codigo.trim();
    if (code.length !== 6) return;
    try {
      const out = await unirse(code);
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
        <Text style={styles.subtitle}>{tr("tabs.ligas.subtitulo")}</Text>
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
              <Text style={styles.bigSub}>{tr("common.cargando")}</Text>
            </View>
          ) : boards.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyRank}>{tr("tabs.ligas.sinLiga")}</Text>
            </View>
          ) : (
            boards.map((board) => (
              <LeagueCard key={board.group.id} board={board} styles={styles} tr={tr} />
            ))
          )}

          <View style={styles.card}>
            <Text style={styles.cardLabel}>{tr("tabs.ligas.privadas")}</Text>
            <TextField
              label={tr("tabs.ligas.nombre")}
              value={nombre}
              onChangeText={setNombre}
              maxLength={40}
              autoCapitalize="sentences"
            />
            <Button
              title={tr("tabs.ligas.crear")}
              onPress={() => void onCrear()}
              loading={creating}
              disabled={!nombre.trim()}
            />
            <TextField
              label={tr("tabs.ligas.codigo")}
              value={codigo}
              onChangeText={(v) => setCodigo(v.toUpperCase())}
              maxLength={6}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <Button
              title={tr("tabs.ligas.unirse")}
              variant="ghost"
              onPress={() => void onUnirse()}
              loading={joining}
              disabled={codigo.trim().length !== 6}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function rankingOf(board: LigaBoard): LigaRanked[] {
  const nearby = board.nearby;
  const me = board.me;
  if (!me) return nearby;
  if (nearby.some((r) => r.participantId === me.participantId)) {
    return [...nearby].sort((a, b) => a.rank - b.rank);
  }
  return [...nearby, me].sort((a, b) => a.rank - b.rank);
}

function LeagueCard({
  board,
  styles,
  tr,
}: {
  board: LigaBoard;
  styles: ReturnType<typeof makeStyles>;
  tr: ReturnType<typeof useTranslation>["t"];
}) {
  const title =
    board.group.type === "private"
      ? (board.group.name ?? tr("tabs.ligas.privada"))
      : (board.league?.name ?? tr("tabs.ligas.ligaGlobal"));
  const recovered = board.me?.recoveredSeconds ?? 0;
  const rows = rankingOf(board);
  return (
    <View style={styles.card}>
      <View style={styles.boardHead}>
        <LeagueMark board={board} />
        <View style={styles.boardHeadText}>
          <Text style={styles.cardLabel}>
            {board.group.type === "private" ? tr("tabs.ligas.privada") : tr("tabs.ligas.ligaGlobal")}
          </Text>
          <Text style={styles.boardTitle}>{title}</Text>
        </View>
      </View>
      <Text style={styles.big}>{formatRecoveredSeconds(recovered, tr)}</Text>
      {board.me?.rank != null ? (
        <Text style={styles.bigSub}>{tr("tabs.ligas.puesto", { rank: board.me.rank })}</Text>
      ) : (
        <Text style={styles.bigSub}>{tr("tabs.ligas.sinPuesto")}</Text>
      )}
      <Text style={[styles.cardLabel, styles.rankHeading]}>{tr("tabs.ligas.ranking")}</Text>
      {rows.length === 0 ? (
        <Text style={styles.emptyRank}>{tr("tabs.ligas.sinRanking")}</Text>
      ) : (
        rows.map((row) => (
          <RankRow
            key={row.participantId}
            row={row}
            isMe={row.participantId === board.me?.participantId}
            styles={styles}
            tr={tr}
          />
        ))
      )}
    </View>
  );
}

function RankRow({
  row,
  isMe,
  styles,
  tr,
}: {
  row: LigaRanked;
  isMe: boolean;
  styles: ReturnType<typeof makeStyles>;
  tr: ReturnType<typeof useTranslation>["t"];
}) {
  const label = isMe
    ? tr("tabs.ligas.vos")
    : row.isBot
      ? tr("tabs.ligas.rival")
      : tr("tabs.ligas.participante");
  return (
    <View style={[styles.rankRow, isMe && styles.rankRowMe]}>
      <Text style={[styles.rankNum, isMe && styles.rankMeText]}>{row.rank}</Text>
      <Text style={[styles.rankName, isMe && styles.rankMeText]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.rankTime, isMe && styles.rankMeText]}>
        {formatRecoveredSeconds(row.recoveredSeconds, tr)}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg, paddingBottom: TAB_BAR_CLEARANCE },
    flex: { flex: 1 },
    header: {
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.sm,
      paddingBottom: t.spacing.sm,
      gap: 2,
    },
    title: {
      fontSize: t.fontSize.title,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      letterSpacing: -0.4,
    },
    subtitle: { fontSize: t.fontSize.body, fontFamily: brandFonts.body, color: t.colors.textSoft },
    list: { padding: t.spacing.lg, gap: t.spacing.md, paddingBottom: 32 },
    card: {
      gap: 12,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.lg,
      padding: 16,
      ...t.shadow.card,
    },
    cardLabel: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: t.colors.textSoft,
    },
    boardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
    boardHeadText: { flex: 1, minWidth: 0, gap: 2 },
    boardTitle: {
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
    },
    rankHeading: { marginTop: 4 },
    big: {
      fontSize: 26,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      lineHeight: 32,
    },
    bigSub: {
      fontSize: 14,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
    emptyRank: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
    },
    rankRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: t.radius.md,
    },
    rankRowMe: { backgroundColor: t.colors.accentSoft },
    rankNum: {
      width: 28,
      fontSize: t.fontSize.button,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
    },
    rankName: {
      flex: 1,
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body600,
      color: t.colors.text,
    },
    rankTime: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body600,
      color: t.colors.textSoft,
    },
    rankMeText: { color: t.colors.accentText },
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
      color: t.colors.text,
      textAlign: "center",
    },
    retry: { alignSelf: "stretch" },
  });
