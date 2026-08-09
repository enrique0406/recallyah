import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { BottomSheet } from "../../shell/BottomSheet";
import { useHabits } from "../habits/useHabits";
import { stripTags, colorForTag } from "../habits/tags";
import {
  getSelectedHabitMapItemId,
  setSelectedHabitMapItemId,
} from "../../widgets/resolveHabitMapWidget";
// Import SIN sufijo: Metro resuelve WidgetSync.android.tsx en Android y
// WidgetSync.tsx en iOS automáticamente (mismo patrón que app/_layout.tsx) —
// los dos exportan `refreshHabitMapWidget` con la misma firma.
import { refreshHabitMapWidget } from "../../widgets/WidgetSync";

// Hoja "Qué hábito mostrar en el widget" (Ajustes → widget Mapa del hábito).
// Estilo: MISMO patrón "card + actionRow + divider" que ya usa el resto de
// Ajustes (secciones Cuenta/Preferencias/Legal) — no un picker con chips o
// swatches nuevos. La elección se guarda en SecureStore (ver
// resolveHabitMapWidget.ts) y se lee desde WidgetSync.tsx (iOS) /
// androidWidgetContent.ts (Android) — ambos sistemas usan la MISMA
// selección, sin comportamiento distinto por plataforma.
export function HabitWidgetPickerSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { habits, tags, isLoading } = useHabits();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingSelection, setLoadingSelection] = useState(true);
  const [saving, setSaving] = useState(false);

  // Si el hábito guardado ya no existe o se archivó, se trata como "sin
  // selección" acá mismo (además de la limpieza que ya hace
  // resolveHabitMapWidget/androidWidgetContent en cada push) — así la hoja
  // nunca queda sin ninguna fila marcada, aunque todavía no haya corrido un
  // refresh del widget desde que se borró.
  useEffect(() => {
    if (!visible || isLoading) return;
    let active = true;
    setLoadingSelection(true);
    getSelectedHabitMapItemId()
      .then((id) => {
        if (!active) return;
        const stillValid = id !== null && habits.some((h) => h.id === id);
        setSelectedId(stillValid ? id : null);
        if (id !== null && !stillValid) void setSelectedHabitMapItemId(null);
      })
      .finally(() => {
        if (active) setLoadingSelection(false);
      });
    return () => {
      active = false;
    };
  }, [visible, isLoading, habits]);

  const choose = async (id: string | null) => {
    if (saving) return;
    setSaving(true);
    setSelectedId(id);
    await setSelectedHabitMapItemId(id);
    await refreshHabitMapWidget().catch(() => {
      // Sin App Group/módulo nativo todavía (dev client viejo): el próximo
      // cambio de snapshot o vuelta de segundo plano lo reintenta.
    });
    setSaving(false);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} heightPct={0.7}>
      <Text style={styles.title}>{tr("widgets.ajustes.mapaHabito.sheetTitulo")}</Text>
      <Text style={styles.hint}>{tr("widgets.ajustes.mapaHabito.sheetHint")}</Text>

      {isLoading || loadingSelection ? (
        <ActivityIndicator color={t.colors.textFaint} style={{ marginTop: 24 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Pressable
              style={styles.actionRow}
              onPress={() => choose(null)}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedId === null }}
            >
              <View style={styles.rowLead}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.rowLabel}>{tr("widgets.ajustes.mapaHabito.automatico")}</Text>
                  <Text style={styles.rowHint}>{tr("widgets.ajustes.mapaHabito.automaticoHint")}</Text>
                </View>
              </View>
              {selectedId === null && <Check size={18} color={t.colors.accent} />}
            </Pressable>

            {habits.map((item) => {
              const name = stripTags(item.text) || item.text;
              const firstTag = item.tags?.[0];
              const dotColor = firstTag ? colorForTag(firstTag, tags) ?? t.colors.accent : null;
              const on = selectedId === item.id;
              return (
                <View key={item.id}>
                  <View style={styles.divider} />
                  <Pressable
                    style={styles.actionRow}
                    onPress={() => choose(item.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <View style={styles.rowLead}>
                      {dotColor && <View style={[styles.dot, { backgroundColor: dotColor }]} />}
                      <Text style={styles.rowLabel} numberOfLines={1}>
                        {name}
                      </Text>
                    </View>
                    {on && <Check size={18} color={t.colors.accent} />}
                  </Pressable>
                </View>
              );
            })}
          </View>

          {habits.length === 0 && (
            <Text style={styles.empty}>{tr("widgets.ajustes.mapaHabito.sinHabitos")}</Text>
          )}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

// Estilos calcados de app/(tabs)/ajustes.tsx (card/actionRow/divider/rowLead/
// rowLabel/rowHint) — mismo lenguaje visual que el resto de la pantalla, no
// un patrón nuevo.
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    title: { fontSize: 17, fontFamily: brandFonts.h800, color: t.colors.text, marginBottom: 4 },
    hint: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginBottom: 14,
    },
    card: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      borderRadius: t.radius.md,
      overflow: "hidden",
    },
    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: t.spacing.lg,
    },
    divider: { height: 1, backgroundColor: t.colors.border, marginLeft: t.spacing.lg },
    rowLead: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, flex: 1, minWidth: 0 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    rowLabel: { fontSize: t.fontSize.card, fontFamily: brandFonts.body600, color: t.colors.text, flexShrink: 1 },
    rowHint: {
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      marginTop: 2,
      lineHeight: 17,
    },
    empty: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textFaint,
      textAlign: "center",
      marginTop: 24,
    },
  });
