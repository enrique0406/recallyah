import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Archive, Pencil, Trash2 } from "lucide-react-native";
import type { Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { dialogConfirm, dialogError } from "../../shell/dialog";
import { stripTags } from "../habits/tags";
import { useItemMutations } from "./mutations";

// Opciones de un evento (mantener apretada la tarjeta). Mismo criterio que la
// hoja de etiquetas: las acciones destructivas SEPARADAS y explicadas, porque
// hacen cosas muy distintas.
//
//   · Archivar → sale de las listas, CONSERVA su historial y libera cupo del
//                plan. Se restaura desde Ajustes → Eventos archivados.
//   · Borrar   → definitivo. Se lleva las completions (la racha, el heatmap).
export function ItemOptionsSheet({
  item,
  onEdit,
  onClose,
}: {
  item: Item | null;
  /** Si no se pasa, no se ofrece "Editar" (p. ej. donde no hay formulario). */
  onEdit?: (item: Item) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { archiveItem, deleteItem } = useItemMutations();
  const [busy, setBusy] = useState(false);

  const name = item ? stripTags(item.text) || item.text : "";

  const archive = async () => {
    if (!item || busy) return;
    const ok = await dialogConfirm({
      title: "Archivar evento",
      message: "Sale de tus listas y libera cupo, pero conserva su historial. Lo restaurás desde Ajustes.",
      confirmText: "Archivar",
    });
    if (!ok) return;
    setBusy(true);
    archiveItem(item.id)
      .then(onClose)
      .catch(() => dialogError("Ups", "No se pudo archivar. Probá de nuevo."))
      .finally(() => setBusy(false));
  };

  const confirmDelete = async () => {
    if (!item) return;
    const ok = await dialogConfirm({
      title: `¿Borrar "${name}"?`,
      message:
        "Se elimina para siempre, con todo su historial de completadas. No se puede deshacer.\n\nSi solo querés sacarlo de las listas, archivalo: se puede restaurar.",
      tone: "danger",
      confirmText: "Borrar",
    });
    if (!ok) return;
    setBusy(true);
    deleteItem(item.id)
      .then(onClose)
      .catch(() => dialogError("Ups", "No se pudo borrar. Probá de nuevo."))
      .finally(() => setBusy(false));
  };

  return (
    <BottomSheet visible={!!item} onClose={onClose}>
      {item ? (
        <View>
          <Text style={styles.title} numberOfLines={2}>
            {name}
          </Text>

          {busy ? (
            <ActivityIndicator color={t.colors.accent} style={{ marginVertical: 28 }} />
          ) : (
            <>
              {onEdit ? (
                <Pressable
                  style={styles.opt}
                  onPress={() => {
                    onClose();
                    onEdit(item);
                  }}
                >
                  <Pencil size={20} color={t.colors.textSoft} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optTitle}>Editar</Text>
                    <Text style={styles.optSub}>Cambiar nombre, horario, días o etiquetas.</Text>
                  </View>
                </Pressable>
              ) : null}

              <Pressable style={styles.opt} onPress={archive}>
                <Archive size={20} color={t.colors.textSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.optTitle}>Archivar</Text>
                  <Text style={styles.optSub}>
                    Sale de tus listas y libera cupo del plan. Conserva su historial y lo restaurás
                    desde Ajustes.
                  </Text>
                </View>
              </Pressable>

              <Pressable style={styles.opt} onPress={confirmDelete}>
                <Trash2 size={20} color={t.colors.dangerText} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optTitle, { color: t.colors.dangerText }]}>
                    Borrar definitivamente
                  </Text>
                  <Text style={styles.optSub}>
                    Se va con todo su historial de completadas. No se puede deshacer.
                  </Text>
                </View>
              </Pressable>
            </>
          )}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    title: {
      fontSize: 17,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      marginBottom: 6,
    },
    opt: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      marginTop: 8,
    },
    optTitle: { fontSize: 15, fontFamily: brandFonts.h700, color: t.colors.text },
    optSub: {
      fontSize: 12,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 2,
      lineHeight: 16,
    },
  });
