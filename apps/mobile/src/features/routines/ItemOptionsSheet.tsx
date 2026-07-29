import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Archive, Pencil, Trash2 } from "lucide-react-native";
import type { Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { dialogConfirm, dialogError } from "../../shell/dialog";
import { stripTags } from "../habits/tags";
import { useItemMutations } from "./mutations";

// Mismo tiempo (+ margen) que el `withTiming(0, { duration: 200 })` de cierre
// en shell/BottomSheet.tsx. Cada opción de este menú abre OTRO modal
// (confirmación o el formulario de editar) apenas se elige: si ese modal se
// presenta mientras el de esta hoja todavía está cerrándose (el `<Modal>` de
// RN sigue montado durante la animación de salida), en iOS la transición
// nativa de UIKit queda esperando a que termine el `dismiss` anterior antes
// de aceptar el próximo `present` — eso es lo que se ve como que la app se
// congela (o tarda varios segundos) al tocar cualquier opción. Por eso hay
// que esperar a que ESTA hoja termine de cerrarse antes de abrir la próxima.
const SHEET_CLOSE_MS = 220;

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

  const name = item ? stripTags(item.text) || item.text : "";

  // Cierra esta hoja YA y, recién cuando termina de desmontarse del todo,
  // corre `fn` (que puede abrir el próximo modal).
  const closeThen = (fn: () => void) => {
    onClose();
    setTimeout(fn, SHEET_CLOSE_MS);
  };

  const archive = () => {
    if (!item) return;
    const id = item.id;
    closeThen(async () => {
      const ok = await dialogConfirm({
        title: "Archivar evento",
        message:
          "Sale de tus listas y libera cupo, pero conserva su historial. Lo restaurás desde Ajustes.",
        confirmText: "Archivar",
      });
      if (!ok) return;
      try {
        await archiveItem(id);
      } catch {
        dialogError("Ups", "No se pudo archivar. Probá de nuevo.");
      }
    });
  };

  const confirmDelete = () => {
    if (!item) return;
    const id = item.id;
    const label = name;
    closeThen(async () => {
      const ok = await dialogConfirm({
        title: `¿Borrar "${label}"?`,
        message:
          "Se elimina para siempre, con todo su historial de completadas. No se puede deshacer.\n\nSi solo querés sacarlo de las listas, archivalo: se puede restaurar.",
        tone: "danger",
        confirmText: "Borrar",
      });
      if (!ok) return;
      try {
        await deleteItem(id);
      } catch {
        dialogError("Ups", "No se pudo borrar. Probá de nuevo.");
      }
    });
  };

  return (
    <BottomSheet visible={!!item} onClose={onClose}>
      {item ? (
        <View>
          <Text style={styles.title} numberOfLines={2}>
            {name}
          </Text>

          {onEdit ? (
            <Pressable
              style={styles.opt}
              onPress={() => {
                const it = item;
                closeThen(() => onEdit(it));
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
