import type React from "react";
import {
  FlexWidget,
  ImageWidget,
  OverlapWidget,
  TextWidget,
  type ColorProp,
} from "react-native-android-widget";
import { getWidgetThemeOrDefault } from "../src/widgets/themes";
import { deepLinkFor } from "../src/widgets/deepLink";
import { spriteAspect } from "../src/widgets/spriteAspect";
import { SPRITE_ASSETS } from "../src/widgets/spriteAssets";
import { brandFonts } from "../src/theme/fonts";

// Metro resuelve este archivo (.android.tsx) en vez de RecallyahStatusWidget.tsx
// (SwiftUI) automáticamente en Android — mismo nombre exportado, dos
// implementaciones nativas distintas. Ver WIDGETS.md sección 2 para el diseño.
//
// Diferencia clave con iOS: `systemSmall` de iOS SIEMPRE renderiza a 158pt, así
// que ahí las constantes de WIDGETS.md se hardcodearon en pt. En Android el
// tamaño real varía por launcher/densidad (`WidgetInfo.width/height`, en dp),
// así que acá las mismas proporciones de la sección 2 se recalculan en cada
// render contra el tamaño REAL de esta instancia del widget.
//
// Dos zonas apiladas (NO superpuestas): copy arriba (38%) + personaje abajo
// (62%) — a diferencia de iOS (ZStack), acá el texto y el personaje no
// comparten espacio. El personaje se contiene contra SU propia zona (nunca
// más grande que ella) para no depender de ningún sangrado: cualquier
// contenedor en esta librería (OverlapWidget→FrameLayout, FlexWidget→
// LinearLayout) clipea a sus propios bounds por default de Android
// (`clipChildren=true`, no hay forma de desactivarlo desde JS), así que un
// sprite más grande que su caja SIEMPRE se ve recortado — no hay forma de que
// "sangre" de verdad más allá de su zona.
const CORNER_RADIUS_FRAC = 0.235;
const COPY_ZONE_H_FRAC = 0.38;
const COPY_PADDING_X_FRAC = 0.095;
const COPY_FONT_SIZE_FRAC = 0.1;
const CHAR_MAX_WIDTH_FRAC = 1.0;
const HALO_VIEWBOX = 200; // mismo viewBox 0 0 200 200 que themes.ts

const TEXT_LIGHT: ColorProp = "#ffffff";
const TEXT_DARK: ColorProp = "#241e30";

export interface RecallyahStatusWidgetProps {
  themeId: string;
  copy: string;
  /** Tamaño real de ESTA instancia del widget (dp) — de WidgetInfo. */
  width: number;
  height: number;
}

export function RecallyahStatusWidget({
  themeId,
  copy: copyProp,
  width,
  height,
}: RecallyahStatusWidgetProps): React.JSX.Element {
  // Defensivo, igual que en iOS (RecallyahStatusWidget.tsx): react-native-
  // android-widget no renderiza JS en vivo para la vista previa del picker
  // (usa `previewImage`, que no configuramos), así que acá no es la causa del
  // negro — pero un id desconocido no debería tirar y dejar el widget roto.
  const theme = getWidgetThemeOrDefault(themeId);
  const copy = copyProp || theme.copy;
  const textColor = theme.textTone === "light" ? TEXT_LIGHT : TEXT_DARK;

  const copyZoneH = Math.round(height * COPY_ZONE_H_FRAC);
  const charZoneH = Math.max(0, height - copyZoneH);
  const cornerRadius = Math.round(Math.min(width, height) * CORNER_RADIUS_FRAC);

  // Contain-fit contra SU zona (charZoneH), nunca contra el ancho solo: así
  // el personaje entra siempre completo (cabeza y pies) sin importar el
  // aspect ratio del sprite.
  const spriteSource = SPRITE_ASSETS[theme.sprite];
  const aspect = spriteAspect(theme.sprite);
  let spriteW = Math.round(width * CHAR_MAX_WIDTH_FRAC);
  let spriteH = Math.round(spriteW / aspect);
  if (spriteH > charZoneH) {
    spriteH = charZoneH;
    spriteW = Math.round(spriteH * aspect);
  }

  // Semicírculo (plano abajo, curvo arriba), no círculo completo: al estar
  // anclado al fondo de la zona, la mitad inferior de un círculo entero
  // siempre queda detrás del personaje o cortada por el borde — sin esa
  // mitad desperdiciada, el semicírculo ocupa solo su radio de alto (la
  // mitad de lo que ocupaba el diámetro) y puede ser grande sin quedarse sin
  // espacio vertical. Proporcional al ancho total (fórmula original), con
  // tope en charZoneH por si el widget resulta muy achatado.
  const haloRadius = theme.halo
    ? Math.min(Math.round((theme.halo.r * width) / HALO_VIEWBOX), charZoneH)
    : 0;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: deepLinkFor(theme.id) }}
      accessibilityLabel={copy}
      style={{
        width: "match_parent",
        height: "match_parent",
        borderRadius: cornerRadius,
        overflow: "hidden",
        backgroundGradient: {
          from: theme.bgTop as ColorProp,
          to: theme.bgBottom as ColorProp,
          orientation: "TOP_BOTTOM",
        },
      }}
    >
      {/* Zona de copy: 38% superior, texto grande y centrado (horizontal y
          vertical) dentro de su propia franja. */}
      <FlexWidget
        style={{
          width: "match_parent",
          height: copyZoneH,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: Math.round(width * COPY_PADDING_X_FRAC),
        }}
      >
        <TextWidget
          text={copy}
          maxLines={2}
          truncate="END"
          style={{
            fontSize: Math.round(width * COPY_FONT_SIZE_FRAC),
            // Bricolage: el peso va horneado en el nombre de la familia, no
            // se mezcla con fontWeight (ver src/theme/fonts.ts) — evita el
            // bold sintético de Android.
            fontFamily: brandFonts.h700,
            color: textColor,
            textAlign: "center",
          }}
        />
      </FlexWidget>

      {/* Zona de personaje: 62% inferior. Nada acá usa margin: los hijos
          directos de un OverlapWidget (FrameLayout nativo) pierden su margin
          al agregarse al padre — la lib arma cada view con
          LinearLayout.LayoutParams y FrameLayout.generateLayoutParams()
          descarta esos márgenes al no ser del mismo tipo, quedando todo
          anclado arriba-izquierda sin importar el signo del margin. En su
          lugar, cada hijo va en su propio FlexWidget del tamaño de la zona
          con alignItems/justifyContent (eso sí sobrevive: se traduce a
          `view.setGravity()`, una propiedad del contenedor, no un LayoutParam
          del hijo). */}
      <OverlapWidget style={{ width: "match_parent", height: charZoneH }}>
        {theme.halo ? (
          <FlexWidget style={{ width: "match_parent", height: "match_parent", alignItems: "center", justifyContent: "flex-end" }}>
            <FlexWidget
              style={{
                width: haloRadius * 2,
                height: haloRadius,
                borderTopLeftRadius: haloRadius,
                borderTopRightRadius: haloRadius,
                backgroundColor: theme.halo.color as ColorProp,
              }}
            />
          </FlexWidget>
        ) : null}
        {spriteSource ? (
          <FlexWidget style={{ width: "match_parent", height: "match_parent", alignItems: "center", justifyContent: "flex-end" }}>
            <ImageWidget image={spriteSource} imageWidth={spriteW} imageHeight={spriteH} resizeMode="contain" />
          </FlexWidget>
        ) : null}
      </OverlapWidget>
    </FlexWidget>
  );
}
