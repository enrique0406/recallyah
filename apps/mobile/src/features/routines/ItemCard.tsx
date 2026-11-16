import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import type { Item, Tag } from "@recallyah/schemas";
import { Bell, CalendarDays, Clock, Folder, Lock } from "lucide-react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";
import { itemKind } from "../config/pro";
import { showMiniToast } from "../../shell/MiniToast";
import { FlameIcon } from "../../components/FlameIcon";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { tagCardInk } from "../../theme/theme";
import { TagTexture } from "../../theme/TagTexture";
import { skinById } from "../skins/catalog";
import { hueOf, resolveRoles } from "../skins/derive";
import { SkinBackground } from "../skins/renderers";
import { brandFonts } from "../../theme/fonts";
import { CountCheck } from "../habits/CountCheck";
import { useCompleteCheck } from "../habits/useCompleteCheck";
import { colorForTag, hexToRgb, stripTags } from "../habits/tags";
import { lensLabel, lensOf } from "../../domain/lens";
import { fmtTime, timeRange, todayKey, weekdayShort, WEEKDAY_ORDER } from "../../domain/dates";
import { SwipeRow } from "../../shell/SwipeRow";
import { dialogConfirm } from "../../shell/dialog";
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
// oscurecido). En Rutinas: tap completa, mantener apretado edita.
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
  const { t: tr } = useTranslation();
  const completeCheck = useCompleteCheck();
  const { archiveItem } = useItemMutations();
  const done = count >= target;
  const itemTags = item.tags ?? [];
  const name = stripTags(item.text) || item.text;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const router = useRouter();
  const dayKey = day ?? todayKey();
  const isFuture = dayKey > todayKey();
  // RUTINA = carpeta (spec 2.2): al tocarla se abre SU pantalla con los mini
  // hábitos; la meta muestra "rutina · hechos/total".
  const isRoutine = itemKind(item) === "routine";
  const { data: stepsDone } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
    enabled: isRoutine,
    select: (snap) => {
      const own = (snap.steps ?? []).filter((st) => st.itemId === item.id);
      if (own.length === 0) return null;
      const done = own.filter(
        (st) => ((snap.stepCompletions ?? []).find((c) => c.stepId === st.id && c.day === dayKey)?.count ?? 0) >= st.sets,
      ).length;
      return `${done}/${own.length}`;
    },
  });
  // Completar; en un día futuro no se puede y se avisa (toast que se cierra solo).
  const tryComplete = () => {
    if (!locked) completeCheck(item, day);
    else if (isFuture) showMiniToast(tr("rutina.diaFuturo"));
  };

  const confirmArchive = async () => {
    if (item.fromGym) {
      showMiniToast(tr("rutina.gym.bloqueada"));
      return;
    }
    const ok = await dialogConfirm({
      title: tr("routines.item.pausarTitulo"),
      message: tr("routines.item.pausarMensaje"),
      confirmText: tr("routines.item.pausar"),
    });
    if (ok) archiveItem(item.id);
  };

  // Color de fondo por tag (sólido con el 1er tag; gradiente 2+ queda para más
  // adelante). Sin tags → superficie normal.
  const firstHex = itemTags.length ? colorForTag(itemTags[0], tags) : null;
  const tinted = !!firstHex;
  // SKIN equipado del primer tag (diseño rico: medalla/neón/holográfico…). Se
  // aplica a TODA la tarjeta del evento, tintado por el matiz del color del tag.
  // Render ESTÁTICO en eventos (animate=false): en una lista virtualizada, animar
  // cada tarjeta mata FPS/batería en gama media.
  const firstTag = itemTags.length ? tags.find((tg) => tg.name === itemTags[0]) : undefined;
  const skinId = firstTag?.skinId ?? null;
  const skin = skinId ? skinById(skinId) : null;
  const roles = skin && firstHex ? resolveRoles(skin, hueOf(firstHex)) : null;
  // Ink LEGIBLE: del skin (roles) si hay; si no, por luminancia del color (claro→
  // oscuro, oscuro→claro) para que nombre/días/hora SIEMPRE se noten.
  const cardInk = firstHex ? tagCardInk(hexToRgb(firstHex)) : null;
  const ink = roles ? roles.text : cardInk ? cardInk.text : t.colors.text;
  const inkSoft = roles ? roles.label : cardInk ? cardInk.soft : t.colors.textSoft;
  const timeColor = roles ? roles.text : cardInk ? cardInk.text : t.colors.accentText;
  const textShadow = roles?.textShadow
    ? { textShadowColor: roles.textShadow, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }
    : null;

  const styles = useMemo(() => makeStyles(t), [t]);

  const days =
    item.days && item.days.length > 0
      ? WEEKDAY_ORDER.filter((d) => item.days!.includes(d))
          .map((d) => weekdayShort(d))
          .join(" ")
      : null;

  return (
    <SwipeRow onSwipeRight={() => completeCheck(item, day)} onSwipeLeft={confirmArchive} disabled={locked}>
      {isRoutine ? (
        <View
          style={[
            styles.folderTab,
            tinted
              ? { backgroundColor: firstHex!, borderColor: "transparent" }
              : { backgroundColor: t.colors.surface, borderColor: t.colors.border },
          ]}
        />
      ) : null}
      <View
        onLayout={(e: LayoutChangeEvent) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
        }}
        style={[
          styles.card,
          isRoutine && styles.cardFolder,
          tinted
            ? { backgroundColor: firstHex!, borderColor: "transparent" }
            : { backgroundColor: t.colors.surface, borderColor: t.colors.border },
        ]}
      >
        {/* Fondo del primer tag sobre TODA la tarjeta: el SKIN equipado (diseño) o,
            si no hay skin, la textura del color. Capa aparte con overflow:hidden
            para recortar a las esquinas sin cortar la sombra de la card. */}
        {tinted ? (
          <View
            style={[StyleSheet.absoluteFill, { borderRadius: t.radius.md, overflow: "hidden" }]}
            pointerEvents="none"
          >
            {skin ? (
              <SkinBackground skin={skin} hue={hueOf(firstHex!)} w={size.w} h={size.h} animate={false} />
            ) : (
              <TagTexture hex={firstHex!} rgb={hexToRgb(firstHex!)} />
            )}
          </View>
        ) : null}
        <CountCheck count={count} target={target} onOpen={tryComplete} disabled={locked && !isFuture} />
      <Pressable
        style={styles.body}
        onPress={() => {
          if (isRoutine) router.push(`/rutina/${item.id}?dia=${dayKey}` as Href);
          else tryComplete();
        }}
        onLongPress={() => {
          if (item.fromGym) {
            showMiniToast(tr("rutina.gym.bloqueada"));
            return;
          }
          if (onOptions) onOptions(item);
          else onEdit?.(item);
        }}
        delayLongPress={350}
      >
        <Text
          style={[styles.name, { color: ink }, textShadow, done && styles.done]}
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
              <Text style={[styles.metaText, { color: inkSoft }]}>{tr("tabs.habitRow.congelado")}</Text>
            </View>
          ) : null}
          {item.startTime ? (
            <View style={styles.metaChip}>
              <Clock size={13} color={timeColor} />
              <Text style={[styles.metaText, { color: timeColor }, textShadow]}>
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
          {days ? <Text style={[styles.metaText, { color: inkSoft }, textShadow]}>{days}</Text> : null}
          {itemTags.map((tag) => {
            const hex = colorForTag(tag, tags);
            const bg = hex ?? t.colors.accentSoft;
            const chipInk = hex ? tagCardInk(hexToRgb(hex)).text : t.colors.accentText;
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
              <FlameIcon size={13} />
              <Text style={[styles.metaText, { color: t.colors.streak }]}>
                {tr("routines.item.habito")}
              </Text>
            </View>
          ) : null}
          {isRoutine ? (
            <View style={styles.metaChip}>
              <Folder size={13} color={inkSoft} />
              <Text style={[styles.metaText, { color: inkSoft }]}>
                {stepsDone ? tr("rutina.carpetaProgreso", { progreso: stepsDone }) : tr("rutina.carpeta")}
              </Text>
            </View>
          ) : null}
          {item.date ? (
            <View style={styles.metaChip}>
              <CalendarDays size={13} color={inkSoft} />
              <Text style={[styles.metaText, { color: inkSoft }]}>{tr("routines.item.evento")}</Text>
            </View>
          ) : null}
          {showLens ? (
            <View style={[styles.lensBadge, { backgroundColor: t.colors.surface2 }]}>
              <Text style={styles.lensText}>{lensLabel(lensOf(item))}</Text>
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
      // Oscar (16 oct): más bajitas (antes 14).
      paddingVertical: 8,
      paddingHorizontal: t.spacing.lg,
      ...t.shadow.card,
    },
    body: { flex: 1, minWidth: 0, gap: 2 },
    // Pestaña de la carpeta: arriba a la izquierda, del mismo color que la tarjeta.
    folderTab: {
      width: "38%",
      height: 9,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderTopLeftRadius: 10,
      borderTopRightRadius: 10,
      marginBottom: -1,
      zIndex: 1,
    },
    cardFolder: { borderTopLeftRadius: 0 },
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
