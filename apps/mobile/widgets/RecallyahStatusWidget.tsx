import { Circle, Image, Rectangle, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  aspectRatio,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  resizable,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { SPRITE_ASPECT_RATIOS } from "../src/widgets/spriteAssets";
import { getWidgetThemeOrDefault } from "../src/widgets/themes";

// Constantes de WIDGETS.md sección 2 (idénticas al backup real).
const COPY_ZONE_H = 60;
const COPY_PADDING_X = 15;
const COPY_FONT_SIZE = 13;
const CHAR_MAX_WIDTH = 193;
const WIDGET_REF = 158;

export type RecallyahStatusProps = {
  themeId: string;
  copy: string;
  spriteUri?: string;
};

function RecallyahStatusWidgetComponent(props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  const theme = getWidgetThemeOrDefault(props.themeId);
  const copy = props.copy || theme.copy;
  const textColor = theme.textTone === "light" ? "#FFFFFF" : "#241E30";
  const haloDiameter = theme.halo ? (theme.halo.r * 2 * WIDGET_REF) / 200 : 0;
  const spriteRatio = SPRITE_ASPECT_RATIOS[theme.sprite] ?? 1;

  return (
    <ZStack
      alignment="center"
      modifiers={[
        containerBackground("#000000", "widget"),
        clipShape("containerRelativeShape"),
        widgetURL("recallyah:///"),
      ]}
    >
      <Rectangle
        modifiers={[
          foregroundStyle({
            type: "linearGradient",
            colors: [theme.bgTop, theme.bgBottom],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }),
          frame({ maxWidth: Infinity, maxHeight: Infinity }),
        ]}
      />

      <VStack spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
        <VStack
          alignment="leading"
          modifiers={[
            // minHeight+maxHeight iguales en vez de height exacto: si
            // width/height vienen seteados, FrameModifier usa el overload
            // .frame(width:height:) e ignora maxWidth por completo
            // (ViewModifierRegistry.swift:68-82 en @expo/ui). Con min=max
            // entra al overload flexible y maxWidth: Infinity sí se aplica.
            frame({ minHeight: COPY_ZONE_H, maxHeight: COPY_ZONE_H, maxWidth: Infinity, alignment: "leading" }),
            padding({ horizontal: COPY_PADDING_X }),
          ]}
        >
          <Text
            modifiers={[
              font({ weight: "bold", size: COPY_FONT_SIZE }),
              foregroundStyle(textColor),
              lineLimit(2),
            ]}
          >
            {copy}
          </Text>
        </VStack>

        <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {theme.halo && (
            <Circle
              modifiers={[
                foregroundStyle(theme.halo.color),
                frame({ width: haloDiameter, height: haloDiameter }),
              ]}
            />
          )}
          {props.spriteUri && (
            // @expo/ui no soporta `frame`/`aspectRatio` puestos directo
            // sobre <Image> dentro de un widget (ViewModifierRegistry.
            // applyImageModifier solo implementa "resizable" — el resto se
            // descarta en silencio, dejaba la imagen sin límites y tapaba
            // todo el widget de negro). Por eso el tamaño va en este
            // wrapper: VStack sí pasa por el camino genérico de modifiers,
            // que soporta ambos.
            <VStack
              modifiers={[
                frame({ width: CHAR_MAX_WIDTH }),
                aspectRatio({ ratio: spriteRatio, contentMode: "fit" }),
              ]}
            >
              <Image uiImage={props.spriteUri} modifiers={[resizable()]} />
            </VStack>
          )}
        </ZStack>
      </VStack>
    </ZStack>
  );
}

export const RecallyahStatusWidget = createWidget<RecallyahStatusProps>(
  "RecallyahStatus",
  RecallyahStatusWidgetComponent,
);
