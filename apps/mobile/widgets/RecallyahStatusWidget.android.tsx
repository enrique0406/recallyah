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

// Metro resuelve este archivo (.android.tsx) en vez de RecallyahStatusWidget.tsx
// (SwiftUI) automáticamente en Android — mismo nombre exportado, dos
// implementaciones nativas distintas. Ver WIDGETS.md sección 2 para el diseño.
//
// Diferencia clave con iOS: `systemSmall` de iOS SIEMPRE renderiza a 158pt, así
// que ahí las constantes de WIDGETS.md se hardcodearon en pt. En Android el
// tamaño real varía por launcher/densidad (`WidgetInfo.width/height`, en dp),
// así que acá las mismas proporciones de la sección 2 se recalculan en cada
// render contra el tamaño REAL de esta instancia del widget.
const CORNER_RADIUS_FRAC = 0.235;
const COPY_ZONE_H_FRAC = 0.38;
const COPY_PADDING_X_FRAC = 0.095;
const COPY_FONT_SIZE_FRAC = 0.082;
const CHAR_MAX_WIDTH_FRAC = 1.22; // puede sangrar por los lados/arriba/abajo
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

  const spriteSource = SPRITE_ASSETS[theme.sprite];
  const spriteW = Math.round(width * CHAR_MAX_WIDTH_FRAC);
  const spriteH = Math.round(spriteW / spriteAspect(theme.sprite));

  const haloDiameter = theme.halo ? Math.round((theme.halo.r * 2 * width) / HALO_VIEWBOX) : 0;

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
      {/* Zona de copy: 38% superior, texto en negrita alineado a la izquierda, máx. 2 líneas. */}
      <FlexWidget
        style={{
          width: "match_parent",
          height: copyZoneH,
          alignItems: "flex-start",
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
            fontWeight: "bold",
            color: textColor,
          }}
        />
      </FlexWidget>

      {/* Zona de personaje: 62% inferior. El sprite se ancla abajo-centro y
          puede sangrar por los lados (122% del ancho) y por arriba si es muy
          alto — mismo comportamiento que el ZStack alignment="bottom" de iOS,
          recortado por el overflow:hidden del contenedor raíz. */}
      <OverlapWidget style={{ width: "match_parent", height: charZoneH }}>
        {theme.halo ? (
          <FlexWidget
            style={{
              width: haloDiameter,
              height: haloDiameter,
              borderRadius: haloDiameter / 2,
              backgroundColor: theme.halo.color as ColorProp,
              marginLeft: Math.round((width - haloDiameter) / 2),
              marginTop: Math.round(charZoneH - haloDiameter),
            }}
          />
        ) : null}
        {spriteSource ? (
          <ImageWidget
            image={spriteSource}
            imageWidth={spriteW}
            imageHeight={spriteH}
            resizeMode="contain"
            style={{
              marginLeft: Math.round((width - spriteW) / 2),
              marginTop: Math.round(charZoneH - spriteH),
            }}
          />
        ) : null}
      </OverlapWidget>
    </FlexWidget>
  );
}
