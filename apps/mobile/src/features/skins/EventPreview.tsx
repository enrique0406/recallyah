import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Clock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { brandFonts } from "../../theme/fonts";
import { tagCardInk } from "../../theme/theme";
import { TagTexture } from "../../theme/TagTexture";
import { hexToRgb } from "../habits/tags";
import { hueOf, resolveRoles } from "./derive";
import { skinById } from "./catalog";
import { SkinBackground } from "./renderers";

// Ejemplo de EVENTO con un estilo puesto: mini tarjeta (check + título + hora)
// con el fondo del skin (o color+textura) y texto legible. Muestra cómo se ve un
// evento de verdad con ese diseño — para la vitrina de la tienda (skins y colores).
export function EventPreview({
  skinId,
  color,
  title,
  time = "7:00",
  height = 66,
}: {
  /** Si viene, renderiza el skin (matiz del `color`). Si no, color + textura. */
  skinId?: string | null;
  /** Color del tag: fondo plano + matiz base del skin. */
  color: string;
  title?: string;
  time?: string;
  height?: number;
}) {
  const { t: tr } = useTranslation();
  const displayTitle = title ?? tr("store.eventPreview.tituloDemo");
  const [w, setW] = useState(0);
  const skin = skinId ? skinById(skinId) : null;
  const hue = hueOf(color);
  const roles = skin ? resolveRoles(skin, hue) : null;
  const ink = roles ? roles.text : tagCardInk(hexToRgb(color)).text;
  const shadow = roles?.textShadow
    ? { textShadowColor: roles.textShadow, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }
    : null;

  return (
    <View
      style={[styles.card, { height, backgroundColor: color }]}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {skin ? (
          <SkinBackground skin={skin} hue={hue} w={w} h={height} animate={false} />
        ) : (
          <TagTexture hex={color} rgb={hexToRgb(color)} w={w} h={height} />
        )}
      </View>

      <View style={[styles.check, { borderColor: ink }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: ink }, shadow]} numberOfLines={1}>
          {displayTitle}
        </Text>
        <View style={styles.metaRow}>
          <Clock size={11} color={ink} />
          <Text style={[styles.meta, { color: ink }, shadow]}>{time}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    overflow: "hidden",
    paddingHorizontal: 12,
  },
  check: { width: 24, height: 24, borderRadius: 999, borderWidth: 2.5 },
  title: { fontSize: 14, fontFamily: brandFonts.h700 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  meta: { fontSize: 12, fontFamily: brandFonts.body600 },
});
