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

// Campos YA RESUELTOS por WidgetSync.tsx (JS normal, con getWidgetTheme y
// SPRITE_ASPECT_RATIOS en scope) en vez de un `themeId` crudo: la función
// "widget" se extrae como fuente y se reevalúa en la extensión con el scope
// limitado a props/environment — cualquier const de módulo o import usado
// adentro tira ReferenceError ahí (causa real del bug del negro, ver
// PROGRESS.md). Por eso los valores de layout de abajo (60/15/13/193/158) van
// inlineados como literales en vez de const de módulo.
export type RecallyahStatusProps = {
  bgTop: string;
  bgBottom: string;
  textColor: string;
  copy: string;
  haloColor?: string;
  haloR?: number;
  spriteUri?: string;
  spriteRatio?: number;
};

function RecallyahStatusWidgetComponent(props: RecallyahStatusProps, _environment: WidgetEnvironment) {
  "widget";

  const haloDiameter = props.haloR ? (props.haloR * 2 * 158) / 200 : 0;
  const spriteRatio = props.spriteRatio ?? 1;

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
            colors: [props.bgTop, props.bgBottom],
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
            frame({ minHeight: 60, maxHeight: 60, maxWidth: Infinity, alignment: "leading" }),
            padding({ horizontal: 15 }),
          ]}
        >
          <Text
            modifiers={[
              // El nombre de familia es el PostScript name REAL embebido en
              // el .ttf (tabla `name`, nameID 6) — "BricolageGrotesque-Bold",
              // NO "BricolageGrotesque_700Bold" (esa es la convención de
              // archivo/@expo-google-fonts, no lo que necesita Font.custom
              // acá). Empaquetado a la extensión por plugins/withWidgetFont.js.
              font({ family: "BricolageGrotesque-Bold", size: 13 }),
              foregroundStyle(props.textColor),
              lineLimit(2),
            ]}
          >
            {props.copy}
          </Text>
        </VStack>

        <ZStack alignment="bottom" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {props.haloColor && haloDiameter > 0 && (
            <Circle
              modifiers={[
                foregroundStyle(props.haloColor),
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
                aspectRatio({ ratio: spriteRatio, contentMode: "fit" }),
                frame({ width: 193 }),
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
