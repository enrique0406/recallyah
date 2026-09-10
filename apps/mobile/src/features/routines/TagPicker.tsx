import { useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Tag } from "@recallyah/schemas";
import { Plus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { tagInk } from "../../theme/theme";
import { TagTexture } from "../../theme/TagTexture";
import { hexToRgb } from "../habits/tags";
import { brandFonts } from "../../theme/fonts";
import { showPro, usePlan } from "../config/pro";
import { useStylePicker } from "../store/stylePicker";
import { normalizeTagName } from "../../domain/tags";

// Selector de #tags para el sheet: chips de los tags existentes (tap = adjuntar/
// quitar) + input para crear uno nuevo (nombre nuevo → se crea al guardar, con
// el primer color libre). El tope es del PLAN (5 gratis / 12 Pro): al chocarlo
// en gratis se ofrece Pro. Versión simple; recolorear queda para después.
export function TagPicker({
  available,
  selected,
  onChange,
  onEditStyle,
}: {
  available: Tag[];
  selected: string[];
  onChange: (names: string[]) => void;
  /** Si se pasa, el long-press no abre el Modal global (evita anidar hojas). */
  onEditStyle?: (tag: Tag) => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { isPro, maxTags } = usePlan();
  const openStyle = useStylePicker();
  const editStyle = onEditStyle ?? ((tag: Tag) => openStyle(tag, available));
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const [input, setInput] = useState("");

  const known = useMemo(() => new Map(available.map((tg) => [tg.name, tg.color])), [available]);
  const pending = selected.filter((n) => !known.has(n)); // nuevos, aún sin crear
  // Los `pending` todavía no existen en el server, pero ya ocupan cupo: contarlos
  // evita ofrecer un tag más que después el POST rebota con 409.
  const distinctCount = new Set([...available.map((a) => a.name), ...selected]).size;
  const canAdd = distinctCount < maxTags;

  const toggle = (name: string) =>
    onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name]);

  const add = () => {
    const name = normalizeTagName(input);
    if (!name || selected.includes(name) || !canAdd) return;
    onChange([...selected, name]);
    setInput("");
  };

  // onLongPress (solo tags existentes) → abre el picker de color/estilo.
  const chip = (name: string, color: string | undefined, on: boolean, tag?: Tag) => {
    // Sin color propio (tag nuevo aún sin crear): cae al acento.
    if (!color) {
      return (
        <Pressable
          key={name}
          style={[styles.chip, { backgroundColor: on ? t.colors.accentSoft : t.colors.surface2 }]}
          onPress={() => toggle(name)}
        >
          <Text style={[styles.chipText, { color: on ? t.colors.accentText : t.colors.textSoft }]}>
            #{name}
          </Text>
        </Pressable>
      );
    }
    // El tag SIEMPRE muestra su color: tinte suave sin seleccionar, pleno al
    // elegirlo (+ aro en su tono oscuro para que la selección se note igual).
    // Mantener apretado = cambiar su diseño (color/estilo).
    const rgb = hexToRgb(color);
    const ink = tagInk(rgb);
    const startHold = () => {
      if (!tag) return;
      held.current = false;
      if (holdTimer.current) clearTimeout(holdTimer.current);
      holdTimer.current = setTimeout(() => {
        held.current = true;
        editStyle(tag);
      }, 400);
    };
    const endHold = () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
      holdTimer.current = null;
    };

    return (
      <Pressable
        key={name}
        onPress={() => {
          if (held.current) {
            held.current = false;
            return;
          }
          toggle(name);
        }}
        onPressIn={startHold}
        onPressOut={endHold}
        onLongPress={() => {
          if (!tag) return;
          held.current = true;
          editStyle(tag);
        }}
        delayLongPress={450}
        style={[
          styles.chip,
          { backgroundColor: on ? color : `rgba(${rgb}, 0.28)`, overflow: "hidden" },
          on && { borderColor: ink },
        ]}
      >
        {/* Textura del estilo cuando está seleccionado (color pleno). */}
        {on ? (
          <View
            style={[StyleSheet.absoluteFill, { borderRadius: t.radius.pill, overflow: "hidden" }]}
            pointerEvents="none"
          >
            <TagTexture hex={color} rgb={rgb} />
          </View>
        ) : null}
        <Text style={[styles.chipText, { color: ink }]}>#{name}</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.chips}>
        {/* Tap = adjuntar/quitar del evento. Mantener apretado = cambiar su
            color/estilo (abre el picker con los diseños que compraste). */}
        {available.map((tg) => chip(tg.name, tg.color, selected.includes(tg.name), tg))}
        {pending.map((name) => chip(name, undefined, true))}
      </View>
      {available.length > 0 ? (
        <Text style={styles.chipHint}>{tr("routines.tagPicker.hintColor")}</Text>
      ) : null}
      {canAdd ? (
        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            placeholder={tr("routines.tagPicker.placeholder")}
            placeholderTextColor={t.colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={add}
            returnKeyType="done"
          />
          <Pressable style={styles.addBtn} onPress={add} accessibilityLabel={tr("routines.tagPicker.agregar")}>
            <Plus size={18} color={t.colors.onAccent} />
          </Pressable>
        </View>
      ) : isPro ? (
        // Un Pro llenó la paleta: no hay nada que ofrecerle, solo el dato.
        <Text style={styles.limit}>{tr("routines.tagPicker.maximo", { maxTags })}</Text>
      ) : (
        <Pressable style={styles.limitCta} onPress={() => showPro("tags")} hitSlop={6}>
          <Text style={styles.limit}>
            {tr("routines.tagPicker.limiteGratis", { maxTags })}{" "}
            <Text style={styles.limitLink}>{tr("routines.tagPicker.pasarAPro")}</Text>
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
    chipHint: { fontSize: 12, fontFamily: brandFonts.body, color: t.colors.textFaint },
    // borde transparente base: al seleccionar se colorea sin cambiar el tamaño.
    chip: {
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: t.radius.pill,
      borderWidth: 2,
      borderColor: "transparent",
    },
    chipText: { fontSize: 14, fontFamily: brandFonts.h700 },
    addRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    input: {
      flex: 1,
      height: 42,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface2,
      borderWidth: 1,
      borderColor: t.colors.border,
      paddingHorizontal: 12,
      fontSize: 15,
      color: t.colors.text,
    },
    addBtn: {
      width: 42,
      height: 42,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    limitCta: { paddingVertical: 2 },
    limit: { fontSize: 13, fontFamily: brandFonts.body, color: t.colors.textFaint },
    limitLink: { fontFamily: brandFonts.h700, color: t.colors.accentText },
  });
