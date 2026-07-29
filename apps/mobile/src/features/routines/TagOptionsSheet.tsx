import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Trash2, Unlink } from "lucide-react-native";
import type { Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { tagInk } from "../../theme/theme";
import { TagTexture } from "../../theme/TagTexture";
import { hexToRgb } from "../habits/tags";
import { BottomSheet } from "../../shell/BottomSheet";
import { dialogConfirm, dialogError } from "../../shell/dialog";
import { useItemMutations } from "./mutations";

// Mismo tiempo (+ margen) que el `withTiming(0, { duration: 200 })` de cierre
// en shell/BottomSheet.tsx. Ver el porqué en ItemOptionsSheet.tsx: presentar
// el modal de confirmación mientras esta hoja todavía está cerrándose deja
// trabada la transición nativa en iOS (se siente como que la app se congela).
const SHEET_CLOSE_MS = 220;

// Opciones de una etiqueta. Las DOS formas de borrarla, bien separadas, porque
// hacen cosas MUY distintas:
//
//   · Quitar la etiqueta  → se despega de sus N eventos. Los eventos QUEDAN.
//   · Borrar con eventos  → se lleva puestos los N eventos y su historial de
//                           completions. Definitivo. Por eso pide confirmación
//                           aparte y va en rojo.
export function TagOptionsSheet({
  tag,
  itemCount,
  onClose,
}: {
  tag: Tag | null;
  itemCount: number;
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { deleteTag } = useItemMutations();

  // Cierra esta hoja YA y, recién cuando termina de desmontarse del todo,
  // corre `fn` (que abre el modal de confirmación).
  const closeThen = (fn: () => void) => {
    onClose();
    setTimeout(fn, SHEET_CLOSE_MS);
  };

  const run = async (id: string, withItems: boolean) => {
    try {
      await deleteTag(id, withItems);
    } catch {
      dialogError("Ups", "No se pudo borrar la etiqueta. Probá de nuevo.");
    }
  };

  // Quitar la etiqueta no borra eventos, pero sí toca los N que la usan: se
  // confirma igual, con el número adelante para que se vea el alcance.
  const confirmSoloEtiqueta = () => {
    if (!tag) return;
    const id = tag.id;
    const label = tag.name;
    const count = itemCount;
    closeThen(async () => {
      const ok = await dialogConfirm({
        title: `¿Quitar #${label}?`,
        message:
          count > 0
            ? `Se despega de sus ${count} eventos, que quedan como están. La etiqueta desaparece.`
            : "La etiqueta desaparece. No tiene eventos asociados.",
        confirmText: "Quitar",
      });
      if (ok) run(id, false);
    });
  };

  const confirmWithItems = () => {
    if (!tag) return;
    const id = tag.id;
    const label = tag.name;
    const count = itemCount;
    closeThen(async () => {
      const ok = await dialogConfirm({
        title: `¿Borrar #${label} y sus ${count} eventos?`,
        message: `Se eliminan los ${count} eventos que tienen esta etiqueta, con todo su historial de completadas. No se puede deshacer.`,
        tone: "danger",
        confirmText: "Sí, borrar todo",
      });
      if (ok) run(id, true);
    });
  };

  const rgb = tag ? hexToRgb(tag.color) : "0,0,0";

  return (
    <BottomSheet visible={!!tag} onClose={onClose}>
      {tag ? (
        <View style={{ gap: 6 }}>
          <View style={styles.head}>
            <View style={[styles.chip, { backgroundColor: tag.color, overflow: "hidden" }]}>
              <View
                style={[StyleSheet.absoluteFill, { borderRadius: t.radius.pill, overflow: "hidden" }]}
                pointerEvents="none"
              >
                <TagTexture hex={tag.color} rgb={rgb} />
              </View>
              <Text style={[styles.chipText, { color: tagInk(rgb) }]}>#{tag.name}</Text>
            </View>
            <Text style={styles.count}>
              {itemCount === 1 ? "en 1 evento" : `en ${itemCount} eventos`}
            </Text>
          </View>

          <Pressable style={styles.opt} onPress={confirmSoloEtiqueta}>
            <Unlink size={20} color={t.colors.textSoft} />
            <View style={{ flex: 1 }}>
              <Text style={styles.optTitle}>Quitar la etiqueta</Text>
              <Text style={styles.optSub}>
                {itemCount > 0
                  ? `Se despega de sus ${itemCount} eventos. Los eventos quedan.`
                  : "No la usa ningún evento."}
              </Text>
            </View>
          </Pressable>

          <Pressable style={styles.opt} onPress={confirmWithItems} disabled={itemCount === 0}>
            <Trash2 size={20} color={itemCount === 0 ? t.colors.textFaint : t.colors.dangerText} />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.optTitle,
                  itemCount === 0 ? { color: t.colors.textFaint } : { color: t.colors.dangerText },
                ]}
              >
                Borrar la etiqueta Y sus eventos
              </Text>
              <Text style={styles.optSub}>
                {itemCount > 0
                  ? `Elimina los ${itemCount} eventos y su historial. No se puede deshacer.`
                  : "No hay eventos con esta etiqueta."}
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
    head: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
    chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: t.radius.pill },
    chipText: { fontSize: 15, fontFamily: brandFonts.h700 },
    count: { fontSize: 13, fontFamily: brandFonts.body600, color: t.colors.textFaint },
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
