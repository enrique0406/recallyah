import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Tag } from "@recallyah/schemas";
import { Plus } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { tagInk, TAG_PALETTE } from "../../theme/theme";
import { hexToRgb } from "../habits/tags";
import { brandFonts } from "../../theme/fonts";

// Selector de #tags para el sheet: chips de los tags existentes (tap = adjuntar/
// quitar) + input para crear uno nuevo (nombre nuevo → se crea al guardar, con
// el primer color libre). Máx 5 tags distintos. Versión simple; recolorear/
// gestionar color queda para después.
export function TagPicker({
  available,
  selected,
  onChange,
}: {
  available: Tag[];
  selected: string[];
  onChange: (names: string[]) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [input, setInput] = useState("");

  const known = useMemo(() => new Map(available.map((tg) => [tg.name, tg.color])), [available]);
  const pending = selected.filter((n) => !known.has(n)); // nuevos, aún sin crear
  const distinctCount = new Set([...available.map((a) => a.name), ...selected]).size;
  const canAdd = distinctCount < TAG_PALETTE.length;

  const toggle = (name: string) =>
    onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name]);

  const add = () => {
    const name = input.trim().toLowerCase();
    if (!name || selected.includes(name) || !canAdd) return;
    onChange([...selected, name]);
    setInput("");
  };

  const chip = (name: string, color: string | undefined, on: boolean) => {
    const bg = on ? color ?? t.colors.accentSoft : t.colors.surface2;
    const ink = on && color ? tagInk(hexToRgb(color)) : t.colors.textSoft;
    return (
      <Pressable key={name} style={[styles.chip, { backgroundColor: bg }]} onPress={() => toggle(name)}>
        <Text style={[styles.chipText, { color: ink }]}>#{name}</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.chips}>
        {available.map((tg) => chip(tg.name, tg.color, selected.includes(tg.name)))}
        {pending.map((name) => chip(name, undefined, true))}
      </View>
      {canAdd ? (
        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            placeholder="Nuevo #tag"
            placeholderTextColor={t.colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={add}
            returnKeyType="done"
          />
          <Pressable style={styles.addBtn} onPress={add} accessibilityLabel="Agregar tag">
            <Plus size={18} color={t.colors.onAccent} />
          </Pressable>
        </View>
      ) : (
        <Text style={styles.limit}>Llegaste al máximo de {TAG_PALETTE.length} etiquetas.</Text>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: t.radius.pill },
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
    limit: { fontSize: 13, color: t.colors.textFaint },
  });
