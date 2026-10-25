import { useMemo, useState } from "react";
import { EmptyGecko } from "../../components/EmptyGecko";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Dumbbell, RotateCcw, Trash2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";
import { dialogConfirm, dialogError } from "../../shell/dialog";
import { useItemMutations } from "../routines/mutations";

/** Cuántos eventos archivados tiene (para la fila de Ajustes que lleva acá). */
export function useArchivedCount(): number {
  const { data: snap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  return (snap?.items ?? []).filter((it) => it.archived).length;
}

// Lista de archivados. La usa la pantalla `/archivados` (se entra desde Ajustes).
// Archivar es lo BLANDO: el evento sale
// de las listas y libera cupo del plan, pero conserva su historial. Acá se puede:
//   · Restaurar → vuelve a las listas y vuelve a ocupar cupo (puede dar 403 si el
//     plan gratis ya está lleno; ahí la mutación abre la hoja Pro).
//   · Borrar    → definitivo, se lleva las completions. Pide confirmación.
export function ArchivedItems() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { data: snap, isLoading } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const { restoreItem, deleteItem } = useItemMutations();
  const [busyId, setBusyId] = useState<string | null>(null);

  const archived = useMemo(
    () => (snap?.items ?? []).filter((it) => it.archived),
    [snap?.items],
  );

  const restore = (item: Item) => {
    if (busyId) return;
    setBusyId(item.id);
    // El 403 (plan lleno) ya abre la hoja Pro desde la mutación: acá no avisamos
    // dos veces, solo soltamos el spinner.
    restoreItem(item.id)
      .catch(() => undefined)
      .finally(() => setBusyId(null));
  };

  const confirmDelete = async (item: Item) => {
    if (busyId) return;
    const ok = await dialogConfirm({
      title: tr("tabs.archivados.borrarTitulo", { texto: item.text }),
      message: tr("tabs.archivados.borrarMensaje"),
      tone: "danger",
      confirmText: tr("common.borrar"),
    });
    if (!ok) return;
    setBusyId(item.id);
    deleteItem(item.id)
      .catch(() => dialogError(tr("common.ups"), tr("tabs.archivados.errorBorrar")))
      .finally(() => setBusyId(null));
  };

  if (isLoading) return <ActivityIndicator color={t.colors.accent} style={{ marginVertical: 16 }} />;

  if (archived.length === 0) {
    return (
      <EmptyGecko size={88}>{tr("tabs.archivados.vacio")}</EmptyGecko>
    );
  }

  return (
    <View style={styles.card}>
      {archived.map((item, i) => {
        const Icon = item.isHabit ? Dumbbell : CalendarDays;
        const busy = busyId === item.id;
        return (
          <View key={item.id} style={[styles.row, i > 0 && styles.rowBorder]}>
            <Icon size={17} color={t.colors.textFaint} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {item.text}
              </Text>
              <Text style={styles.meta}>
                {item.isHabit
                  ? tr("tabs.archivados.tipoHabito")
                  : item.date
                    ? tr("tabs.archivados.tipoEvento")
                    : tr("tabs.archivados.tipoRutina")}
                {item.startTime ? ` · ${item.startTime}` : ""}
              </Text>
            </View>

            {busy ? (
              <ActivityIndicator color={t.colors.accent} />
            ) : (
              <>
                <Pressable
                  onPress={() => restore(item)}
                  hitSlop={8}
                  style={styles.action}
                  accessibilityLabel={tr("tabs.archivados.restaurarA11y", { texto: item.text })}
                >
                  <RotateCcw size={18} color={t.colors.accentText} />
                </Pressable>
                <Pressable
                  onPress={() => confirmDelete(item)}
                  hitSlop={8}
                  style={styles.action}
                  accessibilityLabel={tr("tabs.archivados.borrarA11y", { texto: item.text })}
                >
                  <Trash2 size={18} color={t.colors.dangerText} />
                </Pressable>
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: "hidden",
    },
    row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
    rowBorder: { borderTopWidth: 1, borderTopColor: t.colors.border },
    name: { fontSize: 15, fontFamily: brandFonts.h700, color: t.colors.text },
    meta: { fontSize: 12, fontFamily: brandFonts.body, color: t.colors.textFaint, marginTop: 1 },
    action: { padding: 6 },
    empty: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: 14,
    },
    emptyText: {
      fontSize: 13,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      lineHeight: 19,
    },
  });
