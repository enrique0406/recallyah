import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Hand, PartyPopper, Search, SquarePlus, X } from "lucide-react-native";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { Button } from "../../components/Button";
import { SPRITE_ASPECT_RATIOS, SPRITE_ASSETS } from "../../widgets/spriteAssets";
import { getWidgetThemeOrDefault } from "../../widgets/themes";
import { useWidgetTutorial, WIDGET_TUTORIAL_SEEN_KEY } from "./tutorialStore";

const LAGARTO_LISTO = require("../../../assets/motivational/lagarto5.png");

// 4 pasos fijos (mantener presionado → + → buscar → agregar). Ícono +
// claves de traducción: el texto se resuelve adentro de <TutorialBody/>, que
// es quien tiene `tr()`.
const STEPS = [
  { Icon: Hand, titleKey: "widgets.tutorial.paso1Titulo", bodyKey: "widgets.tutorial.paso1Cuerpo" },
  { Icon: SquarePlus, titleKey: "widgets.tutorial.paso2Titulo", bodyKey: "widgets.tutorial.paso2Cuerpo" },
  { Icon: Search, titleKey: "widgets.tutorial.paso3Titulo", bodyKey: "widgets.tutorial.paso3Cuerpo" },
  { Icon: PartyPopper, titleKey: "widgets.tutorial.paso4Titulo", bodyKey: "widgets.tutorial.paso4Cuerpo" },
] as const;

// Dos temas del catálogo de widgets, elegidos solo por contraste de color
// (dorado cálido + magenta oscuro) para la pareja decorativa que asoma arriba
// de la tarjeta. No tienen relación con el tema que el usuario tenga elegido.
const PREVIEW_THEME_BACK = "axo_fuerza";
const PREVIEW_THEME_FRONT = "gko_trofeo";

/**
 * Tutorial "cómo agregar el widget", estilo lección de Duolingo: un paso corto
 * a la vez, ícono grande, barra de progreso arriba, transición suave entre
 * pasos. Se monta UNA vez en el layout raíz (junto a AppDialog/ProUpgrade) y
 * se abre con showWidgetTutorial() — sea por el trigger automático (a los 5
 * días de uso) o por la fila de Ajustes.
 *
 * Cierre = "ya lo vio", SIEMPRE (completarlo, saltarlo con la X, tocar afuera,
 * o reabrirlo desde Ajustes y cerrarlo): una sola clave, sin importar por
 * dónde entró.
 */
export function WidgetTutorialModal() {
  const { open, hide } = useWidgetTutorial();
  const [step, setStep] = useState(0);

  // Vuelve al paso 1 cada vez que se abre (incluida la reapertura manual
  // desde Ajustes después de ya haberlo terminado una vez).
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const close = () => {
    hide();
    void SecureStore.setItemAsync(WIDGET_TUTORIAL_SEEN_KEY, "1").catch(() => {});
  };

  return (
    <Modal transparent visible={open} statusBarTranslucent animationType="fade" onRequestClose={close}>
      <TutorialBody
        step={step}
        onNext={() => setStep((s) => Math.min(s + 1, STEPS.length - 1))}
        onClose={close}
      />
    </Modal>
  );
}

function TutorialBody({
  step,
  onNext,
  onClose,
}: {
  step: number;
  onNext: () => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduce = useReducedMotion();
  const { width: winW } = useWindowDimensions();

  // Tarjeta angosta con tope, y los "widgets" que asoman arriba relativos a
  // ella (no a dp fijos): en pantalla chica no se comen el ancho disponible.
  const cardWidth = Math.min(winW * 0.86, 340);
  const previewSize = Math.round(cardWidth * 0.3);
  const peekOverlap = Math.round(previewSize * 0.55);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const opacity = useSharedValue(1);
  const translateX = useSharedValue(0);
  const iconScale = useSharedValue(1);

  // Cada paso entra con un leve desliz + fundido, y el ícono con un "pop" de
  // resorte — el mismo tipo de microinteracción que ya usa AppDialog, aplicado
  // acá a cada paso en vez de a la apertura del diálogo entero.
  useEffect(() => {
    if (reduce) {
      opacity.value = 1;
      translateX.value = 0;
      iconScale.value = 1;
      return;
    }
    opacity.value = 0;
    translateX.value = 16;
    iconScale.value = 0.6;
    opacity.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    translateX.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
    iconScale.value = withSpring(1, { damping: 13, stiffness: 180 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: iconScale.value }] }));

  return (
    <View style={styles.root}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel={tr("common.cerrar")}
      />

      <View style={[styles.cardWrap, { width: cardWidth, marginTop: peekOverlap }]}>
        {/* Pareja de widgets 2×2 que asoma sobre el borde superior — vista
            previa decorativa, no son widgets reales ni interactivos. */}
        <View
          pointerEvents="none"
          style={[styles.previewStack, { top: -peekOverlap, height: previewSize }]}
        >
          <WidgetPreview
            themeId={PREVIEW_THEME_BACK}
            gradientId="wtPreviewBack"
            size={previewSize}
            style={[styles.previewTile, styles.previewBack, t.shadow.raised]}
          />
          <WidgetPreview
            themeId={PREVIEW_THEME_FRONT}
            gradientId="wtPreviewFront"
            size={previewSize}
            style={[
              styles.previewTile,
              styles.previewFront,
              { marginLeft: -Math.round(previewSize * 0.42) },
              t.shadow.raised,
            ]}
          />
        </View>

        <View style={[styles.card, { paddingTop: peekOverlap + t.spacing.lg }]}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={tr("common.cerrar")}
          >
            <X size={18} color={t.colors.textFaint} />
          </Pressable>

          <View style={styles.progressRow}>
            {STEPS.map((_, i) => (
              <View key={i} style={[styles.progressSeg, i <= step && styles.progressSegOn]} />
            ))}
          </View>

          <Animated.View style={[styles.content, contentStyle]}>
            {isLast ? (
              <Animated.View style={iconStyle}>
                <Image source={LAGARTO_LISTO} style={styles.lagarto} resizeMode="contain" />
              </Animated.View>
            ) : (
              <Animated.View style={[styles.badge, iconStyle]}>
                <current.Icon size={34} color={t.colors.accent} />
              </Animated.View>
            )}
            <Text style={styles.title}>{tr(current.titleKey)}</Text>
            <Text style={styles.desc}>{tr(current.bodyKey)}</Text>
          </Animated.View>

          <View style={styles.footer}>
            <Button
              title={isLast ? tr("dialog.entendido") : tr("common.continuar")}
              onPress={isLast ? onClose : onNext}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

// Mini "vista previa" de un widget 2×2: mismo degradado vertical + sprite
// apoyado abajo que renderiza el widget real (RecallyahStatusWidget), pero
// dibujado en RN puro (react-native-svg) porque el widget real vive en
// @expo/ui y no se puede montar dentro de una pantalla normal.
function WidgetPreview({
  themeId,
  gradientId,
  size,
  style,
}: {
  themeId: string;
  gradientId: string;
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = getWidgetThemeOrDefault(themeId);
  const sprite: ImageSourcePropType | undefined = SPRITE_ASSETS[theme.sprite];
  const ratio = SPRITE_ASPECT_RATIOS[theme.sprite] ?? 1;
  const spriteW = size * 0.6;
  const spriteH = spriteW / ratio;
  const haloSize = size * 0.7;

  return (
    <View style={[{ width: size, height: size, borderRadius: size * 0.24, overflow: "hidden" }, style]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.bgTop} />
            <Stop offset="1" stopColor={theme.bgBottom} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={size} height={size} fill={`url(#${gradientId})`} />
      </Svg>
      {theme.halo ? (
        <View
          style={{
            position: "absolute",
            bottom: -haloSize * 0.22,
            left: (size - haloSize) / 2,
            width: haloSize,
            height: haloSize,
            borderRadius: haloSize / 2,
            backgroundColor: theme.halo.color,
          }}
        />
      ) : null}
      {sprite ? (
        <Image
          source={sprite}
          resizeMode="contain"
          style={{
            position: "absolute",
            bottom: 0,
            left: (size - spriteW) / 2,
            width: spriteW,
            height: spriteH,
          }}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, alignItems: "center", justifyContent: "center", padding: t.spacing.xxl },
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "#000",
      opacity: 0.55,
    },

    cardWrap: { alignItems: "center" },

    // La pareja de widgets asoma en ABSOLUTO por encima del borde de la
    // tarjeta (top negativo == peekOverlap): mitad afuera, mitad tapada por
    // el propio padding superior de la card, que es lo que da la sensación
    // de profundidad ("clavados" en el borde).
    previewStack: {
      position: "absolute",
      left: 0,
      right: 0,
      flexDirection: "row",
      justifyContent: "center",
      zIndex: 5,
      elevation: 5,
    },
    previewTile: {},
    previewBack: {
      transform: [{ rotate: "-9deg" }],
      zIndex: 1,
      elevation: 4,
    },
    previewFront: {
      transform: [{ rotate: "7deg" }],
      zIndex: 2,
      elevation: 6,
    },

    // Tarjeta chica y bien redondeada — a propósito más redondeada que el
    // resto de los diálogos de la app (t.radius.lg): esta es una pieza
    // puntual, no un modal de confirmación genérico.
    card: {
      width: "100%",
      backgroundColor: t.colors.surfaceModal,
      borderRadius: 28,
      borderBottomWidth: 4,
      borderBottomColor: t.colors.cardLip,
      paddingHorizontal: t.spacing.xl,
      paddingBottom: t.spacing.lg,
      overflow: "hidden",
      ...t.shadow.pop,
    },

    closeBtn: {
      position: "absolute",
      top: t.spacing.md,
      right: t.spacing.md,
      zIndex: 10,
      width: 30,
      height: 30,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.surface2,
      alignItems: "center",
      justifyContent: "center",
    },

    progressRow: { flexDirection: "row", gap: 6, marginBottom: t.spacing.lg },
    progressSeg: {
      flex: 1,
      height: 5,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface2,
    },
    progressSegOn: { backgroundColor: t.colors.accent },

    content: { alignItems: "center", gap: t.spacing.sm },

    badge: {
      width: 72,
      height: 72,
      borderRadius: t.radius.full,
      backgroundColor: t.colors.accentSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.xs,
    },
    lagarto: { width: 108, height: 108, marginBottom: t.spacing.xs },

    title: {
      fontSize: 18,
      fontFamily: brandFonts.h800,
      color: t.colors.text,
      textAlign: "center",
      letterSpacing: t.letterSpacing.tight,
    },
    desc: {
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.body,
      color: t.colors.textSoft,
      textAlign: "center",
      lineHeight: 20,
    },

    footer: { marginTop: t.spacing.xl },
  });
