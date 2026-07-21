import { memo, useMemo } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { Item, Tag } from "@recallyah/schemas";
import { Bell, CalendarDays, Clock, Flame, Lock } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { tagInk } from "../../theme/theme";
import { TagTexture } from "../../theme/TagTexture";
import { brandFonts } from "../../theme/fonts";
import { CountCheck } from "../habits/CountCheck";
import { useCompleteCheck } from "../habits/useCompleteCheck";
import { colorForTag, hexToRgb, stripTags } from "../habits/tags";
import { LENS_LABEL, lensOf } from "../../domain/lens";
import { fmtTime, timeRange, WEEKDAY_LABELS, WEEKDAY_ORDER } from "../../domain/dates";
import { SwipeRow } from "../../shell/SwipeRow";
import { useItemMutations } from "./mutations";

interface Props {
  item: Item;
  count: number;
  target: number;
  tags: Tag[];
  /** Recibe el item para que la pantalla pueda pasar un callback ESTABLE (si fuera
   * `() => void`, la lista crearía una closure nueva por card en cada render y el
   * memo de abajo no acertaría nunca). */
  onEdit?: (item: Item) => void;
  /** Mantener apretada la tarjeta → hoja de opciones (editar / archivar / borrar).
   * Igual que las etiquetas. También recibe el item, para que sea una ref estable. */
  onOptions?: (item: Item) => void;
  showLens?: boolean;
  /** Día (DayKey) sobre el que se registra la completación. Default: hoy. */
  day?: string;
  /** Bloquea completar (p.ej. días futuros en el calendario). */
  locked?: boolean;
}

// Tarjeta de rutina (DESIGN-TOKENS §6.2 + ItemCard del web): check contador +
// texto + meta (hora / recordatorio / días / #tags / hábito / lente). Si tiene
// tags, la card se tiñe con el color del primer tag (texto en su tono
// oscurecido). Tap en el cuerpo edita (abre el CreateSheet).
function ItemCardBase({
  item,
  count,
  target,
  tags,
  onEdit,
  onOptions,
  showLens,
  day,
  locked,
}: Props) {
  const t = useTheme();
  const completeCheck = useCompleteCheck();
  const { archiveItem } = useItemMutations();
  const done = count >= target;
  const itemTags = item.tags ?? [];
  const name = stripTags(item.text) || item.text;

  const confirmArchive = () =>
    Alert.alert("Pausar rutina", "Se archiva y sale de tus listas. Podés reactivarla luego.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Pausar", style: "destructive", onPress: () => archiveItem(item.id) },
    ]);

  // Color de fondo por tag (sólido con el 1er tag; gradiente 2+ queda para más
  // adelante). Sin tags → superficie normal.
  const firstHex = itemTags.length ? colorForTag(itemTags[0], tags) : null;
  const tinted = !!firstHex;
  const ink = firstHex ? tagInk(hexToRgb(firstHex)) : t.colors.text;
  const inkSoft = firstHex ? tagInk(hexToRgb(firstHex)) : t.colors.textSoft;

  const styles = useMemo(() => makeStyles(t), [t]);

  const days =
    item.days && item.days.length > 0
      ? WEEKDAY_ORDER.filter((d) => item.days!.includes(d))
          .map((d) => WEEKDAY_LABELS[d])
          .join(" ")
      : null;

  return (
    <SwipeRow onSwipeRight={() => completeCheck(item, day)} onSwipeLeft={confirmArchive} disabled={locked}>
      <View
        style={[
          styles.card,
          tinted
            ? { backgroundColor: firstHex!, borderColor: "transparent" }
            : { backgroundColor: t.colors.surface, borderColor: t.colors.border },
        ]}
      >
        {/* Textura del primer tag sobre TODA la tarjeta (si el color la trae).
            Capa aparte con overflow:hidden para recortarla a las esquinas sin
            cortar la sombra de la card. */}
        {tinted ? (
          <View
            style={[StyleSheet.absoluteFill, { borderRadius: t.radius.md, overflow: "hidden" }]}
            pointerEvents="none"
          >
            <TagTexture hex={firstHex!} rgb={hexToRgb(firstHex!)} />
          </View>
        ) : null}
        <CountCheck count={count} target={target} onOpen={() => completeCheck(item, day)} disabled={locked} />
      <Pressable
        style={styles.body}
        onPress={() => onEdit?.(item)}
        onLongPress={() => onOptions?.(item)}
        delayLongPress={350}
        disabled={!onEdit && !onOptions}
      >
        <Text
          style={[styles.name, { color: ink }, done && styles.done]}
          numberOfLines={2}
        >
          {name}
        </Text>
        <View style={styles.meta}>
          {/* Congelado por el plan gratis: se ve y conserva TODO su historial, pero no
              se puede completar. Sin el candado, el check simplemente no responde y la
              tarjeta parece rota. */}
          {item.frozen ? (
            <View style={styles.metaChip}>
              <Lock size={13} color={inkSoft} />
              <Text style={[styles.metaText, { color: inkSoft }]}>Congelado</Text>
            </View>
          ) : null}
          {item.startTime ? (
            <View style={styles.metaChip}>
              <Clock size={13} color={t.colors.accentText} />
              <Text style={[styles.metaText, { color: t.colors.accentText }]}>
                {timeRange(item.startTime, item.endTime)}
              </Text>
            </View>
          ) : null}
          {item.reminderTime ? (
            <View style={styles.metaChip}>
              <Bell size={13} color={inkSoft} />
              <Text style={[styles.metaText, { color: inkSoft }]}>{fmtTime(item.reminderTime)}</Text>
            </View>
          ) : null}
          {days ? <Text style={[styles.metaText, { color: inkSoft }]}>{days}</Text> : null}
          {itemTags.map((tag) => {
            const hex = colorForTag(tag, tags);
            const bg = hex ?? t.colors.accentSoft;
            const chipInk = hex ? tagInk(hexToRgb(hex)) : t.colors.accentText;
            return (
              <View key={tag} style={[styles.chip, { backgroundColor: bg, overflow: "hidden" }]}>
                {/* Mismo estilo (textura) del tag sobre el chip, si el color la trae. */}
                {hex ? (
                  <View
                    style={[StyleSheet.absoluteFill, { borderRadius: t.radius.pill, overflow: "hidden" }]}
                    pointerEvents="none"
                  >
                    <TagTexture hex={hex} rgb={hexToRgb(hex)} />
                  </View>
                ) : null}
                <Text style={[styles.chipText, { color: chipInk }]}>#{tag}</Text>
              </View>
            );
          })}
          {item.isHabit ? (
            <View style={styles.metaChip}>
              <Flame size={13} color={t.colors.streak} />
              <Text style={[styles.metaText, { color: t.colors.streak }]}>hábito</Text>
            </View>
          ) : null}
          {item.date ? (
            <View style={styles.metaChip}>
              <CalendarDays size={13} color={inkSoft} />
              <Text style={[styles.metaText, { color: inkSoft }]}>evento</Text>
            </View>
          ) : null}
          {showLens ? (
            <View style={[styles.lensBadge, { backgroundColor: t.colors.surface2 }]}>
              <Text style={styles.lensText}>{LENS_LABEL[lensOf(item)]}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      </View>
    </SwipeRow>
  );
}

export const ItemCard = memo(ItemCardBase);

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.spacing.md,
      borderWidth: 1,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
      ...t.shadow.card,
    },
    body: { flex: 1, minWidth: 0, gap: 5 },
    name: {
      fontSize: t.fontSize.card,
      fontFamily: brandFonts.h700,
      lineHeight: 20,
    },
    done: { textDecorationLine: "line-through", opacity: 0.55 },
    meta: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: t.spacing.sm,
    },
    metaChip: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: { fontSize: t.fontSize.meta, fontFamily: brandFonts.body600 },
    chip: {
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: t.radius.pill,
    },
    chipText: { fontSize: t.fontSize.meta, fontFamily: brandFonts.h700 },
    lensBadge: {
      paddingVertical: 2,
      paddingHorizontal: 8,
      borderRadius: t.radius.pill,
    },
    lensText: {
      fontSize: 11,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
    },
  });
