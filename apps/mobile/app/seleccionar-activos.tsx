import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Lock, X } from "lucide-react-native";
import type { Item } from "@recallyah/schemas";
import { useTheme, type Theme } from "../src/theme/useTheme";
import { brandFonts } from "../src/theme/fonts";
import { api } from "../src/lib/api";
import { SNAPSHOT_KEY } from "../src/features/habits/api";
import { FREE_LIMITS } from "../src/features/config/pro";
import { dialogError, dialogInfo } from "../src/shell/dialog";
import { useSnapshotItems } from "../src/features/config/useSnapshotItems";

// Pantalla de selección del downgrade (D4). Se llega desde el aviso de "tenés
// elementos congelados".
//
// Nada se borra nunca: el usuario elige cuáles de sus elementos quedan ACTIVOS
// (hasta el tope del plan gratis) y el resto queda congelado — visible, con todo su
// historial, su racha y sus puntos intactos, pero sin poder completarse ni editarse.
// Volver a Pro lo descongela todo solo.
export default function SeleccionarActivos() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const router = useRouter();
  const qc = useQueryClient();
  const items = useSnapshotItems();
  const [guardando, setGuardando] = useState(false);

  // Arranca con lo que ya está activo (lo que el servidor eligió por uso reciente).
  const [elegidos, setElegidos] = useState<Set<string>>(
    () => new Set(items.filter((i) => !i.frozen).map((i) => i.id)),
  );

  const tope = FREE_LIMITS.events;
  const restantes = tope - elegidos.size;

  const alternar = (id: string) => {
    // El aviso va FUERA del updater: React puede reejecutarlo (StrictMode, o al
    // reconciliar), y ahí un diálogo encolado dos veces se ve dos veces.
    if (!elegidos.has(id) && elegidos.size >= tope) {
      void dialogInfo(
        "Sin espacio",
        `El plan gratis permite ${tope} elementos activos. Desmarcá otro para activar este.`,
        { tone: "warning" },
      );
      return;
    }
    setElegidos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const guardar = async () => {
    if (guardando) return;
    setGuardando(true);
    try {
      await api.setActiveItems([...elegidos]);
      await qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      router.back();
    } catch {
      void dialogError("Ups", "No se pudo guardar la selección. Probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  const render = ({ item }: { item: Item }) => {
    const activo = elegidos.has(item.id);
    return (
      <Pressable
        style={[styles.row, activo && styles.rowOn]}
        onPress={() => alternar(item.id)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: activo }}
      >
        <View style={[styles.box, activo && styles.boxOn]}>
          {activo ? (
            <Check size={14} color={t.colors.onAccent} strokeWidth={3} />
          ) : (
            <Lock size={12} color={t.colors.textFaint} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowText} numberOfLines={1}>
            {item.text}
          </Text>
          <Text style={styles.rowHint}>
            {activo ? "Activo" : "Congelado — conserva su historial"}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <View style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="Cerrar">
          <X size={22} color={t.colors.textSoft} />
        </Pressable>
        <Text style={styles.barTitle}>Elegí qué queda activo</Text>
        <View style={{ width: 22 }} />
      </View>

      <Text style={styles.intro}>
        Tu plan gratis permite {tope} elementos activos. Elegí cuáles usás ahora: el resto queda
        congelado, pero <Text style={styles.introStrong}>no se borra nada</Text> — conservan su
        historial, sus puntos y su racha, y vuelven solos si pasás a Pro.
      </Text>

      <Text style={styles.counter}>
        {elegidos.size} de {tope} elegidos
        {restantes > 0 ? ` · te quedan ${restantes}` : " · no queda espacio"}
      </Text>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={render}
        contentContainerStyle={styles.list}
      />

      <Pressable style={styles.cta} onPress={() => void guardar()} disabled={guardando}>
        {guardando ? (
          <ActivityIndicator color={t.colors.onAccent} />
        ) : (
          <Text style={styles.ctaText}>Guardar selección</Text>
        )}
      </Pressable>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.colors.bg, paddingHorizontal: t.spacing.lg },
    bar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: t.spacing.md,
    },
    barTitle: { fontSize: 17, fontFamily: brandFonts.h800, color: t.colors.text },
    intro: {
      fontSize: 14,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      lineHeight: 20,
      marginBottom: t.spacing.md,
    },
    introStrong: { fontFamily: brandFonts.h700, color: t.colors.text },
    counter: {
      fontSize: 12,
      fontFamily: brandFonts.h700,
      color: t.colors.textFaint,
      marginBottom: t.spacing.sm,
    },
    list: { paddingBottom: t.spacing.lg, gap: 8 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      padding: 12,
      opacity: 0.6,
    },
    rowOn: { opacity: 1, borderColor: t.colors.accent },
    box: {
      width: 24,
      height: 24,
      borderRadius: t.radius.sm,
      borderWidth: 1,
      borderColor: t.colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    boxOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    rowText: { fontSize: 15, fontFamily: brandFonts.body600, color: t.colors.text },
    rowHint: { fontSize: 12, fontFamily: brandFonts.body, color: t.colors.textFaint, marginTop: 2 },
    cta: {
      height: 50,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.accent,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.accentDeep,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.md,
    },
    ctaText: { fontSize: 16, fontFamily: brandFonts.h800, color: t.colors.onAccent },
  });
