import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { Button } from "../../components/Button";
import {
  getDialogActual,
  responderDialog,
  setDialogSurfaceOpen,
  subscribeDialog,
  type DialogTone,
} from "./dialogStore";

const GECKCOIN = require("../../../assets/coins/geckcoin.png");

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Anfitrión de los diálogos de la app: se monta UNA vez en `app/_layout.tsx` y
// pinta lo que haya al frente de la cola de `dialogStore`. Reemplaza al
// `Alert.alert` del sistema, que en Android es un cuadro de Material ajeno a la
// identidad de la app (otra tipografía, otras esquinas, otro color de botón).
//
// Va DENTRO de los providers de tema para que respete el esquema y el acento
// elegido, pero fuera del `BootGate`: un error de arranque también tiene que
// poder avisar.
export function AppDialog() {
  const actual = useSyncExternalStore(subscribeDialog, getDialogActual, getDialogActual);
  // Sobrevive a que la cola se vacíe, para poder animar la salida y, en iOS,
  // esperar a que el UIViewController nativo se haya ido (`onDismiss`).
  const [saliente, setSaliente] = useState(actual);
  const progress = useSharedValue(0); // 0 = cerrado, 1 = abierto

  useEffect(() => {
    if (actual) {
      setSaliente(actual);
      setDialogSurfaceOpen(true);
      // Spring corto y firme: el diálogo interrumpe al usuario, así que aparece
      // rápido; sin rebote, que en un cuadro de confirmación se lee como juguete.
      progress.value = withSpring(1, { damping: 26, stiffness: 320, mass: 0.7 });
      return;
    }
    progress.value = withTiming(0, { duration: 160 });
    // iOS: el UIViewController sigue unos cientos de ms después de que JS
    // pone `visible=false`. Si desmontamos antes, AdMob se presenta encima y
    // el video queda detrás / la app se pega. Esperamos `onDismiss` y, si no
    // llega, un techo para no dejar el overlay trabado.
    const techo = setTimeout(
      () => {
        setSaliente(null);
        setDialogSurfaceOpen(false);
      },
      Platform.OS === "ios" ? 900 : 220,
    );
    return () => clearTimeout(techo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual]);

  if (!saliente) return null;

  return (
    <Modal
      transparent
      visible={!!actual}
      statusBarTranslucent
      animationType="none"
      // Botón atrás de Android: cancela, nunca confirma.
      onRequestClose={() => responderDialog(false)}
      onShow={() => setDialogSurfaceOpen(true)}
      onDismiss={() => {
        setSaliente(null);
        setDialogSurfaceOpen(false);
      }}
    >
      <Superficie entrada={saliente} progress={progress} />
    </Modal>
  );
}

function Superficie({
  entrada,
  progress,
}: {
  entrada: NonNullable<ReturnType<typeof getDialogActual>>;
  progress: SharedValue<number>;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { width: winW } = useWindowDimensions();
  const { spec } = entrada;
  const tone = spec.tone ?? "neutral";
  const paleta = tonePalette(t, tone);
  const esConfirmacion = !!spec.cancelText;

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value * 0.5 }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { scale: 0.92 + progress.value * 0.08 },
      { translateY: (1 - progress.value) * 14 },
    ],
  }));

  // La moneda del premio se mide contra el viewport, no en dp fijos: en una
  // pantalla chica un tamaño fijo se come el diálogo.
  const monedaSize = Math.round(Math.min(winW * 0.16, 76));

  return (
    <View style={styles.root}>
      <AnimatedPressable
        style={[styles.backdrop, backdropStyle]}
        onPress={() => responderDialog(false)}
        accessibilityLabel={tr("common.cerrar")}
      />
      <Animated.View
        style={[styles.card, cardStyle]}
        accessibilityViewIsModal
        accessibilityRole="alert"
      >
        {tone === "reward" ? (
          <View style={styles.premio}>
            <Image
              source={GECKCOIN}
              style={{ width: monedaSize, height: monedaSize }}
              resizeMode="contain"
            />
            {spec.coins != null ? (
              <Text style={[styles.premioMonto, { color: paleta.color }]}>+{spec.coins}</Text>
            ) : null}
          </View>
        ) : (
          <View style={[styles.badge, { backgroundColor: paleta.soft }]}>
            <paleta.Icono size={26} color={paleta.color} />
          </View>
        )}

        <Text style={styles.title}>{spec.title}</Text>
        {spec.message ? <Text style={styles.message}>{spec.message}</Text> : null}

        <View style={[styles.acciones, esConfirmacion && styles.accionesFila]}>
          {esConfirmacion ? (
            <View style={styles.accionCol}>
              <Button
                title={spec.cancelText!}
                variant="ghost"
                onPress={() => responderDialog(false)}
              />
            </View>
          ) : null}
          <View style={styles.accionCol}>
            <Button
              title={spec.confirmText ?? (esConfirmacion ? tr("common.confirmar") : tr("dialog.entendido"))}
              variant={tone === "danger" ? "danger" : "primary"}
              onPress={() => responderDialog(true)}
            />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

// Cada tono trae su color, su tinte de fondo y su símbolo. El "reward" comparte
// el color de la racha (dorado/naranja) pero no usa ícono: dibuja la moneda.
function tonePalette(t: Theme, tone: DialogTone) {
  switch (tone) {
    case "danger":
      return { color: t.colors.danger, soft: t.colors.dangerSoft, Icono: TriangleAlert };
    case "success":
      return { color: t.colors.done, soft: t.colors.doneSoft, Icono: CircleCheck };
    case "warning":
      return { color: t.colors.streak, soft: t.colors.streakSoft, Icono: CircleAlert };
    case "reward":
      return { color: t.colors.streakText, soft: t.colors.streakSoft, Icono: CircleCheck };
    default:
      return { color: t.colors.accentText, soft: t.colors.accentSoft, Icono: Info };
  }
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
    },
    // Ancho relativo a la pantalla con tope: en tablet un diálogo a todo lo
    // ancho se lee como una pantalla, no como una interrupción.
    card: {
      width: "100%",
      maxWidth: 420,
      alignItems: "center",
      backgroundColor: t.colors.surfaceModal,
      borderRadius: t.radius.lg,
      // Mismo "labio" 3D que las cards y el botón primario (piel sticker).
      borderBottomWidth: 4,
      borderBottomColor: t.colors.cardLip,
      paddingHorizontal: t.spacing.xl,
      paddingTop: t.spacing.xxl,
      paddingBottom: t.spacing.lg,
      ...t.shadow.pop,
    },
    badge: {
      width: 52,
      height: 52,
      borderRadius: t.radius.full,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: t.spacing.md,
    },
    premio: { alignItems: "center", marginBottom: t.spacing.sm },
    premioMonto: {
      fontFamily: brandFonts.h800,
      fontSize: t.fontSize.stat,
      letterSpacing: t.letterSpacing.tight,
      marginTop: t.spacing.xs,
    },
    title: {
      fontFamily: brandFonts.h800,
      fontSize: t.fontSize.brand,
      color: t.colors.text,
      textAlign: "center",
      letterSpacing: t.letterSpacing.tight,
    },
    message: {
      fontFamily: brandFonts.body,
      fontSize: t.fontSize.bodyLg,
      lineHeight: 21,
      color: t.colors.textSoft,
      textAlign: "center",
      marginTop: t.spacing.sm,
    },
    acciones: { alignSelf: "stretch", marginTop: t.spacing.xl },
    accionesFila: { flexDirection: "row", gap: t.spacing.sm },
    accionCol: { flex: 1 },
  });
