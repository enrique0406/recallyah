import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CalendarDays, Pin } from "lucide-react-native";
import type { Note, Tag } from "@recallyah/schemas";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { colorForTag, hexToRgb } from "../habits/tags";
import { normalizeTagName } from "../../domain/tags";
import { TagTexture } from "../../theme/TagTexture";
import { tagCardInk } from "../../theme/theme";
import { skinById } from "../skins/catalog";
import { hueOf } from "../skins/derive";
import { SkinBackground } from "../skins/renderers";
import { bodyLines, deriveTitle, NOTE_COLORS, relTime, tagsOf } from "../../domain/notes";

// Tarjeta de nota (spec Parte 4, notas-v4-ejemplo.png): color pastel según el
// #hashtag (sin hashtag: neutro según el tema), adorno en la esquina, fila con
// fecha relativa y pin, título en negrita, texto y los #hashtags.
// TODO(Oscar, [PENDIENTE]): colores no elegibles, líneas visibles, formato de
// fecha y color con varios hashtags (hoy: el primero).
const NEUTRAL = "#c9b79c";

function hashColor(name: string): string {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return NOTE_COLORS[(h >>> 0) % NOTE_COLORS.length];
}

/** Color del #hashtag: el de la etiqueta guardada o uno fijo según el nombre. */
export function noteTagColor(name: string, tags: Tag[]): string {
  return colorForTag(name, tags) ?? hashColor(name);
}

/** Mezcla dos hex (#rrggbb): w = peso del primero (0–1). */
export function mixHex(a: string, b: string, w: number): string {
  const p = (h: string) => {
    const s = h.replace("#", "");
    const full = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0);
  };
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v * w + y[i] * (1 - w)).toString(16).padStart(2, "0")).join("")}`;
}

function NoteCardBase({
  nota,
  tags,
  onOpen,
  onLongPress,
}: {
  nota: Note;
  tags: Tag[];
  onOpen: () => void;
  onLongPress?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const ntags = tagsOf(nota);
  const color = ntags.length ? noteTagColor(ntags[0], tags) : NEUTRAL;
  const base = t.colors.surface;
  // Oscar (16 oct): la nota HEREDA de su #etiqueta el color y el diseño (skin o
  // textura), igual que las tarjetas de Rutinas.
  const tagObj = ntags.length ? tags.find((tg) => tg.name === normalizeTagName(ntags[0])) : undefined;
  const skin = tagObj?.skinId ? skinById(tagObj.skinId) : null;
  const ink = tagObj ? tagCardInk(hexToRgb(tagObj.color)) : null;
  const bg = tagObj ? tagObj.color : mixHex(color, base, ntags.length ? 0.3 : 0.34);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const preview = bodyLines(nota.body).slice(1).join(" ");

  return (
    <Pressable
      style={[styles.card, { backgroundColor: bg }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      onPress={onOpen}
      onLongPress={onLongPress}
      delayLongPress={350}
    >
      {tagObj ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: 18, overflow: "hidden" }]} pointerEvents="none">
          {skin ? (
            <SkinBackground skin={skin} hue={hueOf(tagObj.color)} w={size.w} h={size.h} animate={false} />
          ) : (
            <TagTexture hex={tagObj.color} rgb={hexToRgb(tagObj.color)} w={size.w} h={size.h} />
          )}
        </View>
      ) : (
        <View style={[styles.corner, { backgroundColor: mixHex(color, base, 0.85) }]} pointerEvents="none" />
      )}
      <View style={[styles.top, { borderBottomColor: mixHex(color, base, 0.45) }]}>
        <CalendarDays size={14} color={t.colors.textSoft} />
        <Text style={[styles.date, ink && { color: ink.soft }]}>{relTime(nota.updatedAt)}</Text>
        {nota.pinned ? <Pin size={14} color={t.colors.textSoft} style={styles.pin} /> : null}
      </View>
      <Text style={[styles.title, ink && { color: ink.text }]} numberOfLines={2}>
        {deriveTitle(nota.body)}
      </Text>
      {preview ? (
        <Text style={[styles.text, ink && { color: ink.soft }]} numberOfLines={4}>
          {preview}
        </Text>
      ) : null}
      {ntags.length ? (
        <View style={styles.tags}>
          {ntags.map((tg) => (
            <View key={tg} style={[styles.tag, { backgroundColor: base }]}>
              <Text style={styles.tagText}>#{tg}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

export const NoteCard = memo(NoteCardBase);

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: { borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 6, overflow: "hidden" },
    corner: { position: "absolute", top: -14, left: -14, width: 40, height: 40, borderRadius: 20 },
    top: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingLeft: 18,
      paddingBottom: 8,
      borderBottomWidth: 1,
    },
    date: { fontFamily: brandFonts.body, fontSize: 13, color: t.colors.textSoft },
    pin: { marginLeft: "auto" },
    title: { fontFamily: brandFonts.h800, fontSize: 18, lineHeight: 23, color: t.colors.text },
    text: { fontFamily: brandFonts.body, fontSize: 14, lineHeight: 20, color: t.colors.textSoft },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    tag: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
    tagText: { fontFamily: brandFonts.h700, fontSize: 13, color: t.colors.text },
  });
