import { useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Plus, Search } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Note } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../src/theme/useTheme";
import { brandFonts } from "../../src/theme/fonts";
import { Button } from "../../src/components";
import { useNotes } from "../../src/features/notes/useNotes";
import { useNoteMutations } from "../../src/features/notes/mutations";
import { NoteRow } from "../../src/features/notes/NoteRow";
import { groupOf, matchesQuery, type NoteGroupKey } from "../../src/domain/notes";
import { TAB_BAR_CLEARANCE } from "../../src/shell/AppTabBar";
import { NotesSkeleton } from "../../src/features/boot/Skeletons";
import { useSkeletonGate } from "../../src/features/boot/useSkeletonGate";

const ts = (n: Note) => new Date(n.updatedAt).getTime();

export default function NotasScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { notes, tags, isLoading, isError, refetch } = useNotes();
  const showSkeleton = useSkeletonGate(isLoading);
  const { addNote, deleteNote } = useNoteMutations();

  const [query, setQuery] = useState("");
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
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return ts(b) - ts(a);
        }),
    [notes, pending, query],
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
          <Text style={styles.emptyMark}>🦎</Text>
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
              {g.items.map((n) => (
                <NoteRow
                  key={n.id}
                  nota={n}
                  tags={tags}
                  onOpen={() => router.push({ pathname: "/nota/[id]", params: { id: n.id } })}
                  onDelete={() => requestDelete(n.id)}
                />
              ))}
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
    emptyMark: { fontSize: 44 },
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
