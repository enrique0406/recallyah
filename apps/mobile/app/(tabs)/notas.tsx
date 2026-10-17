import { useEffect, useMemo, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LayoutGrid, List, Plus, Search } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { DataSnapshot, Note } from "@recallyah/schemas";
import { useQueryClient } from "@tanstack/react-query";
import { useStylePicker } from "../../src/features/store/stylePicker";
import { useItemMutations } from "../../src/features/routines/mutations";
import { SNAPSHOT_KEY } from "../../src/features/habits/api";
import { tic } from "../../src/lib/sound";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { Button } from "../../src/components";
import { useNotes } from "../../src/features/notes/useNotes";
import { useNoteMutations } from "../../src/features/notes/mutations";
import { mixHex, NoteCard, noteTagColor } from "../../src/features/notes/NoteCard";
import { groupOf, matchesQuery, tagsOf, type NoteGroupKey } from "../../src/domain/notes";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { NotesSkeleton } from "../../src/features/boot/Skeletons";
import { useSkeletonGate } from "../../src/features/boot/useSkeletonGate";

// Mismo gecko de la pantalla vacía de Notas de la web.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const GECKO_NOTAS = require("../../assets/gecko-notas.png");

const ts = (n: Note) => new Date(n.updatedAt).getTime();
// Vista Lineal o Cuadrado (spec Parte 4); se recuerda la última elegida.
type View2 = "lineal" | "cuadrado";
const VIEW_KEY = "recallyah.notas-vista";

export default function NotasScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { notes, tags, isLoading, isError, refetch } = useNotes();
  const qc = useQueryClient();
  const openStyle = useStylePicker();
  const { resolveTagIds } = useItemMutations();
  // La etiqueta de una nota es solo un nombre; si todavía no existe como tag
  // con color, se crea (con el color que ya se veía) y se abre el selector.
  const editarColor = async (name: string) => {
    tic();
    let tag = tags.find((x) => x.name === name);
    if (!tag) {
      try {
        const [id] = await resolveTagIds([name], { [name]: noteTagColor(name, tags) });
        const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
        tag = snap?.tags.find((x) => x.id === id);
      } catch {
        return;
      }
    }
    if (tag) openStyle(tag, qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY)?.tags ?? tags);
  };
  const showSkeleton = useSkeletonGate(isLoading);
  const { addNote, deleteNote } = useNoteMutations();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const [view, setView] = useState<View2>("lineal");
  useEffect(() => {
    void SecureStore.getItemAsync(VIEW_KEY)
      .then((v) => v === "cuadrado" && setView("cuadrado"))
      .catch(() => undefined);
  }, []);
  const changeView = (v: View2) => {
    setView(v);
    void SecureStore.setItemAsync(VIEW_KEY, v).catch(() => undefined);
  };
  const allTags = useMemo(() => [...new Set(notes.flatMap(tagsOf))].sort(), [notes]);
  const [pending, setPending] = useState<string | null>(null); // id en borrado suave
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bottomPad = TAB_BAR_CLEARANCE + insets.bottom;

  // Borrado suave con deshacer: oculta la nota y confirma a los 4s.
  const requestDelete = (id: string) => {
    if (timer.current) {
      clearTimeout(timer.current);
      if (pending) deleteNote(pending); // confirma el anterior
    }
    setPending(id);
    timer.current = setTimeout(() => {
      deleteNote(id);
      setPending(null);
      timer.current = null;
    }, 4000);
  };
  const undo = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPending(null);
  };

  const visible = useMemo(
    () =>
      notes
        .filter((n) => n.id !== pending)
        .filter((n) => matchesQuery(n, query))
        .filter((n) => !filter || tagsOf(n).includes(filter))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return ts(b) - ts(a);
        }),
    [notes, pending, query, filter],
  );

  const groups = useMemo(() => {
    const buckets: Record<NoteGroupKey, Note[]> = { today: [], week: [], earlier: [] };
    visible.forEach((n) => buckets[groupOf(n.updatedAt)].push(n));
    return (["today", "week", "earlier"] as NoteGroupKey[])
      .filter((k) => buckets[k].length)
      .map((k) => ({ key: k, items: buckets[k] }));
  }, [visible]);

  const crear = () => {
    const n = addNote("");
    router.push({ pathname: "/nota/[id]", params: { id: n.id } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>{tr("tabs.tabbar.notas")}</Text>
        <View style={styles.search}>
          <Search size={18} color={t.colors.textSoft} />
          <TextInput
            style={styles.searchInput}
            placeholder={tr("tabs.notas.buscar")}
            placeholderTextColor={t.colors.textSoft}
            value={query}
            onChangeText={setQuery}
          />
        </View>
        <View style={styles.bar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.filters}>
            <Pressable style={[styles.pill, filter === null && styles.pillOn]} onPress={() => setFilter(null)}>
              <Text style={[styles.pillText, filter === null && styles.pillTextOn]}>{tr("tabs.calendario.filtros.all")}</Text>
            </Pressable>
            {allTags.map((tg) => {
              const c = noteTagColor(tg, tags);
              const on = filter === tg;
              return (
                <Pressable
                  key={tg}
                  style={[styles.pill, { backgroundColor: on ? c : mixHex(c, t.colors.surface, 0.28) }]}
                  onPress={() => setFilter(on ? null : tg)}
                  // Mantener presionada: cambiar el color/diseño de la etiqueta (Oscar, 16 oct).
                  onLongPress={() => void editarColor(tg)}
                  delayLongPress={350}
                >
                  <Text style={[styles.pillText, { color: on ? "#fff" : mixHex(c, t.colors.text, 0.7) }]}>#{tg}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.views}>
            {(["lineal", "cuadrado"] as const).map((v) => {
              const on = view === v;
              const Icon = v === "lineal" ? List : LayoutGrid;
              return (
                <Pressable key={v} style={[styles.viewBtn, on && styles.viewBtnOn]} onPress={() => changeView(v)} accessibilityState={{ selected: on }}>
                  <Icon size={16} color={on ? t.colors.onAccent : t.colors.textSoft} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {showSkeleton ? (
        // El buscador de arriba es real (vive en la cabecera): el armazón cubre
        // solo los grupos de notas.
        <View style={styles.flex}>
          <NotesSkeleton />
        </View>
      ) : isError ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <Text style={styles.stateLead}>{tr("tabs.notas.errorCarga")}</Text>
          <View style={styles.retry}>
            <Button title={tr("common.reintentar")} variant="ghost" onPress={() => refetch()} />
          </View>
        </View>
      ) : visible.length === 0 ? (
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          {!query ? <Image source={GECKO_NOTAS} style={styles.emptyImg} resizeMode="contain" /> : null}
          <Text style={styles.stateLead}>
            {query ? tr("tabs.notas.sinCoincidencias") : tr("tabs.notas.sinNotas")}
          </Text>
          {!query && <Text style={styles.stateSub}>{tr("tabs.notas.sinNotasSub")}</Text>}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
        >
          {groups.map((g) => (
            <View key={g.key} style={styles.group}>
              <Text style={styles.groupTitle}>{tr(`tabs.notas.grupos.${g.key}`)}</Text>
              <View style={view === "cuadrado" ? styles.grid : styles.listCol}>
                {g.items.map((n) => (
                  <View key={n.id} style={view === "cuadrado" ? styles.gridCell : null}>
                    <NoteCard
                      nota={n}
                      tags={tags}
                      onOpen={() => router.push({ pathname: "/nota/[id]", params: { id: n.id } })}
                      onLongPress={() => requestDelete(n.id)}
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {pending && (
        <View style={[styles.snack, { bottom: bottomPad + 8 }]}>
          <Text style={styles.snackText}>{tr("tabs.notas.notaEliminada")}</Text>
          <Pressable onPress={undo} hitSlop={8}>
            <Text style={styles.snackUndo}>{tr("tabs.notas.deshacer")}</Text>
          </Pressable>
        </View>
      )}

      <Pressable
        style={[styles.fab, { bottom: bottomPad + 8 }]}
        onPress={crear}
        accessibilityLabel={tr("tabs.notas.nuevaNota")}
      >
        <Plus size={26} color={t.colors.onAccent} />
      </Pressable>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    header: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.sm, gap: t.spacing.md },
    bar: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
    filters: { gap: 8, alignItems: "center" },
    pill: { height: 32, paddingHorizontal: 14, borderRadius: 999, justifyContent: "center", backgroundColor: t.colors.surface },
    pillOn: { backgroundColor: t.colors.accent },
    pillText: { fontFamily: brandFonts.h700, fontSize: 14, color: t.colors.textSoft },
    pillTextOn: { color: t.colors.onAccent },
    views: {
      flexDirection: "row",
      gap: 2,
      padding: 3,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    viewBtn: { width: 30, height: 26, borderRadius: 999, alignItems: "center", justifyContent: "center" },
    viewBtnOn: { backgroundColor: t.colors.accent },
    listCol: { gap: 10 },
    grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
    gridCell: { width: "48.5%" },
    title: { fontSize: t.fontSize.titleLg, fontFamily: brandFonts.h800, color: t.colors.text },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.sm,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.spacing.md,
      height: 44,
    },
    searchInput: {
      flex: 1,
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.text,
    },
    list: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md, gap: t.spacing.lg },
    group: { gap: t.spacing.sm },
    groupTitle: {
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.h700,
      color: t.colors.textSoft,
      textTransform: "uppercase",
      letterSpacing: t.letterSpacing.eyebrow,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: t.spacing.sm,
      paddingHorizontal: t.spacing.xl,
    },
    emptyImg: { width: 220, height: 270, opacity: 0.95 },
    stateLead: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      color: t.colors.text,
      textAlign: "center",
    },
    stateSub: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
    },
    retry: { marginTop: t.spacing.sm },
    fab: {
      position: "absolute",
      right: t.spacing.lg,
      width: 56,
      height: 56,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
      ...t.shadow.card,
    },
    snack: {
      position: "absolute",
      left: t.spacing.lg,
      right: t.spacing.lg + 64,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: t.colors.text,
      borderRadius: t.radius.pill,
      paddingVertical: t.spacing.sm,
      paddingHorizontal: t.spacing.lg,
    },
    snackText: { fontSize: t.fontSize.body, fontFamily: brandFonts.body600, color: t.colors.bg },
    snackUndo: { fontSize: t.fontSize.body, fontFamily: brandFonts.h700, color: t.colors.accent },
  });
