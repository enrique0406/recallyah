import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from "react-native";
import { brandFonts } from "../../theme/fonts";
import { resolveRoles } from "./derive";
import { SkinBackground } from "./renderers";
import type { Skin } from "./types";

// Tarjeta de categoría con skin. Dibuja el fondo del skin (SkinBackground) y ENCIMA
// el contenido compartido —#tag, contador, barra— con colores de `resolveRoles`,
// que garantizan contraste (el texto siempre se nota, cambie el skin que cambie).
//
// `animate` sale de: en viewport (`active`) & no scrolleando (`scrolling`) & sin
// reduce-motion. Fuera de eso → render estático (batería/FPS en gama media).
export function CategoryCard({
  skin,
  hue,
  label,
  progress,
  active = true,
  scrolling = false,
  style,
}: {
  skin: Skin;
  hue: number;
  label: string;
  progress: { done: number; total: number };
  /** La tarjeta está en el viewport (FlatList onViewableItemsChanged). Default true. */
  active?: boolean;
  /** La lista está scrolleando: congela animaciones. Default false. */
  scrolling?: boolean;
  style?: ViewStyle;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduceMotion(v));
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const animate = active && !scrolling && !reduceMotion;
  const roles = resolveRoles(skin, hue);
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };

  // La libreta reserva el margen izquierdo para no chocar con argollas/margen.
  const padLeft = skin.id === "libreta" ? 34 : 16;
  const shadow = roles.textShadow
    ? { textShadowColor: roles.textShadow, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }
    : null;

  return (
    <View style={[styles.card, style]} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <SkinBackground skin={skin} hue={hue} w={size.w} h={size.h} animate={animate} />
      </View>

      <View style={[styles.content, { paddingLeft: padLeft }]}>
        <Text numberOfLines={1} style={[styles.name, { color: roles.text }, shadow]}>
          #{label}
        </Text>
        <Text style={[styles.count, { color: roles.text }, shadow]}>
          {progress.done}/{progress.total}
        </Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: roles.bar }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 104,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#111", // fallback mientras mide / si el skin no dibuja
  },
  content: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between",
  },
  name: { fontSize: 16, fontFamily: brandFonts.h800 },
  count: { fontSize: 26, fontFamily: brandFonts.h800, marginTop: "auto" },
  barTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 999 },
});
