import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useQueryClient } from "@tanstack/react-query";
import { flyCoins } from "./coinFlight";
import { playCoinBurst } from "../../lib/sound";
import { useRewardedAds } from "../ads";
import { useTheme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { useVw } from "../../theme/scale";
import type { Theme } from "../../theme/theme";
import { previewCredit, useCoins } from "./useCoins";

const GECKCOIN = require("../../../assets/coins/geckcoin.png");

// VISTA PREVIA (solo desarrollo). El modal real depende de que haya un día
// CERRADO, sin cobrar y con monedas — o sea, no se puede abrir a demanda: hay
// que esperar al día siguiente de haber cumplido. Para verlo mientras se ajusta
// el diseño, arrancá Metro con:
//
//   EXPO_PUBLIC_PREVIEW_REWARD=1 pnpm start
//
// Doblemente cerrado: la bandera se lee UNA vez y va dentro de `__DEV__`, que
// Metro reemplaza por `false` al compilar release. En la app publicada esta rama
// no existe ni aunque alguien deje la variable puesta.
const PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_PREVIEW_REWARD === "1";

const PREVIEW_PENDING = {
  day: "2026-07-19",
  programados: 5,
  cumplidos: 4,
  cap: 8,
  cobrable: 6,
  cobrado: false,
  // En true a propósito: con ADS_ENABLED apagado en el backend el botón ×2 nunca
  // se dibuja, así que esta es la única forma de ver cómo queda con los tres.
  puedeDuplicar: true,
};

// Tarjeta de las monedas del día CERRADO. Aparece al día siguiente, una sola vez.
//
// Es un overlay y no un cartel dentro de una pantalla: el usuario tiene que verla
// entre a la sección que entre, y es el único momento en que la app le pide algo
// antes de dejarlo seguir.
//
// Gemela de `recallyah/frontend/src/features/coins/DailyRewardCard.tsx`.
export function DailyRewardCard() {
  const t = useTheme();
  const qc = useQueryClient();
  const coins = useCoins();
  // En vista previa el contenido es de mentira y los botones NO le pegan al
  // servidor: cobrar de verdad gastaría el día cerrado real y no habría con qué
  // volver a mirar el modal.
  const pending = PREVIEW ? PREVIEW_PENDING : coins.pending;
  const listo = PREVIEW ? true : coins.listo;
  const ocupado = PREVIEW ? false : coins.ocupado;
  // Cerrada a mano: se guarda en memoria, no en disco. Si el usuario reabre la
  // app vuelve a verla, y está bien — no cobrar es perder monedas ganadas.
  const [cerrada, setCerrada] = useState(false);

  const coin = useVw(0.22, { min: 64, max: 120 });
  const styles = useMemo(() => makeStyles(t, coin), [t, coin]);

  // Punto de partida del vuelo: la moneda grande de la tarjeta.
  const coinRef = useRef<View>(null);

  // Flotación lenta de la moneda: "descansa" en el aire en vez de estar clavada.
  // 3px / 3s, muy sutil a propósito — más que eso distrae del número.
  const flota = useSharedValue(0);
  useEffect(() => {
    flota.value = withRepeat(
      withSequence(
        withTiming(-3, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, []);
  const flotaStyle = useAnimatedStyle(() => ({ transform: [{ translateY: flota.value }] }));

  // La barra crece sola al abrir: refuerza que ESO es lo que cumpliste ayer.
  const pct =
    pending.programados > 0
      ? Math.min(100, (pending.cumplidos / pending.programados) * 100)
      : 0;
  const barra = useSharedValue(0);
  useEffect(() => {
    barra.value = withDelay(
      150,
      withTiming(pct, { duration: 600, easing: Easing.bezier(0.2, 0.8, 0.3, 1) }),
    );
  }, [pct]);
  const barraStyle = useAnimatedStyle(() => ({ width: `${barra.value}%` }));

  // Cobrar con vuelo: las monedas salen de la tarjeta hacia el HUD y el modal se
  // retira enseguida, porque taparía el destino del vuelo.
  //
  // El vuelo arranca ANTES de esperar al servidor a propósito: el usuario ya
  // tocó, y hacerlo esperar la ida y vuelta rompe la causa-efecto. Si falla,
  // `useCoins` resincroniza y el saldo vuelve a su valor real.
  const cobrar = (fn: () => void) => {
    if (ocupado) return;
    coinRef.current?.measureInWindow((x, y, w, h) => {
      flyCoins("geckcoin", { x: x + w / 2, y: y + h / 2 }, pending.cobrable);
    });
    playCoinBurst(pending.cobrable);
    fn();
    setTimeout(() => setCerrada(true), 220);
  };

  // En vista previa no se cobra de verdad (no hay día cerrado que cobrar), pero
  // el saldo se acredita en local para ver el efecto completo: vuelo, sonido y
  // contador subiendo.
  const aceptar = PREVIEW ? () => previewCredit(qc, pending.cobrable) : coins.aceptar;
  const duplicar = PREVIEW ? () => previewCredit(qc, pending.cobrable) : coins.duplicar;

  // No hay nada que mostrar si: no cargó, no hay día cerrado, ya se cobró, o el
  // día se falló entero (cobrable 0). De un día en cero no vale la pena hacer
  // ceremonia.
  const visible =
    listo && !cerrada && !!pending.day && !pending.cobrado && pending.cobrable > 0;

  // Anuncio recompensado para el ×2. Se precarga SOLO si la tarjeta está en
  // pantalla y el backend habilitó el duplicado: pedir un anuncio que nadie va a
  // mirar ensucia las métricas de AdMob.
  const ads = useRewardedAds({ precargar: visible && pending.puedeDuplicar });

  // El ×2 ahora CUMPLE lo que promete: primero el anuncio, y solo si lo vio
  // completo se cobra el doble. En vista previa no hay anuncio que mostrar (Expo
  // Go no trae el módulo nativo) ni día real que cobrar, así que se saltea.
  const duplicarConAnuncio = async () => {
    if (ocupado || ads.ocupado) return;
    if (PREVIEW) {
      cobrar(duplicar);
      return;
    }
    const r = await ads.ver();
    if (r.earned) {
      cobrar(duplicar);
      return;
    }
    if (r.error === "load-failed" || r.error === "show-failed") {
      Alert.alert(
        "No se pudo mostrar el anuncio",
        "Probá de nuevo en un rato. Podés cobrar tus monedas sin el ×2 cuando quieras.",
      );
    }
    // Cerrado antes de terminar (`error: null`, sin premio): no se duplica y no
    // hace falta decirle nada — la tarjeta sigue ahí para cobrar normal.
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setCerrada(true)}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityLabel="Monedas del día">
          {/* LA FIRMA: la moneda ROMPE el borde superior, igual que en la cápsula
              del HUD se sale por la izquierda. Es el mismo gesto de la marca. */}
          <Animated.View ref={coinRef} style={[styles.coinWrap, flotaStyle]}>
            <Image source={GECKCOIN} style={styles.coin} resizeMode="contain" />
          </Animated.View>

          <Text style={styles.eyebrow}>AYER</Text>
          <View style={styles.amountRow}>
            <Text style={styles.amount}>{pending.cobrable}</Text>
            {/* "geckcoin" como PÍLDORA, con los colores de la cápsula del HUD: es
                el mismo objeto nombrado igual en los dos lados de la app. Y con
                dos monedas que se escriben parecido, el nombre no puede quedar
                ambiguo. */}
            <Text style={styles.unit}>geckcoin</Text>
          </View>

          {/* El ratio cumplidos/programados es un DATO, no una frase: la barra lo
              muestra y el texto de abajo solo lo nombra. */}
          <View
            style={styles.meter}
            accessibilityRole="progressbar"
            accessibilityLabel={`${pending.cumplidos} de ${pending.programados} cumplidos`}
          >
            <Animated.View style={[styles.meterFill, barraStyle]} />
          </View>
          <Text style={styles.detail}>
            {pending.cumplidos} de {pending.programados}{" "}
            {pending.programados === 1 ? "evento" : "eventos"}
          </Text>

          <Pressable
            onPress={() => cobrar(aceptar)}
            disabled={ocupado}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.accept,
              pressed && !ocupado && styles.acceptPressed,
              ocupado && { opacity: 0.7 },
            ]}
          >
            {ocupado ? (
              <ActivityIndicator color={t.colors.onAccent} />
            ) : (
              <Text style={styles.acceptText}>Cobrar {pending.cobrable}</Text>
            )}
          </Pressable>

          {/* Dos condiciones, las dos necesarias: que el backend lo habilite
              (ADS_ENABLED → `puedeDuplicar`) y que este dispositivo pueda mostrar
              anuncios. Si no hay anuncio posible no ofrecemos el ×2: cobrar el
              doble sin mostrar nada sería regalar monedas por una promesa que no
              se cumple. */}
          {pending.puedeDuplicar && (PREVIEW || ads.disponible) ? (
            <Pressable
              onPress={() => void duplicarConAnuncio()}
              disabled={ocupado || ads.ocupado}
              accessibilityRole="button"
              accessibilityState={{ busy: ads.ocupado }}
              style={({ pressed }) => [
                styles.x2,
                pressed && !ocupado && styles.x2Pressed,
                ads.ocupado && { opacity: 0.7 },
              ]}
            >
              {ads.ocupado ? (
                <ActivityIndicator size="small" color={t.colors.textSoft} />
              ) : (
                <Text style={styles.x2Text}>Ver anuncio ×2</Text>
              )}
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setCerrada(true)}
            disabled={ocupado}
            accessibilityRole="button"
            style={styles.later}
            hitSlop={6}
          >
            <Text style={styles.laterText}>Ahora no</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (t: Theme, coin: number) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.55)",
      alignItems: "center",
      justifyContent: "center",
      padding: t.spacing.lg,
    },
    card: {
      width: "100%",
      maxWidth: 340,
      alignItems: "center",
      backgroundColor: t.colors.surfaceModal,
      borderRadius: t.radius.lg,
      // La moneda asoma por arriba, así que el padding superior la contempla.
      paddingTop: coin * 0.55 + t.spacing.lg,
      paddingHorizontal: t.spacing.lg,
      paddingBottom: t.spacing.lg,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
      ...t.shadow.pop,
      elevation: 12,
    },
    coinWrap: {
      position: "absolute",
      top: -coin * 0.45,
      width: coin,
      height: coin,
    },
    coin: { width: "100%", height: "100%" },
    eyebrow: {
      color: t.colors.textFaint,
      fontSize: t.fontSize.tab,
      fontFamily: brandFonts.h700,
      letterSpacing: 1.6,
    },
    amountRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: t.spacing.xs,
    },
    amount: {
      color: t.colors.text,
      fontSize: 44,
      fontFamily: brandFonts.h800,
      letterSpacing: -1.2,
      lineHeight: 46,
    },
    // Píldora con los colores de la cápsula del HUD (espejo de --coin-* del web).
    unit: {
      overflow: "hidden", // en Android el borderRadius de un Text lo exige
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: t.radius.pill,
      backgroundColor: t.scheme === "dark" ? "#101013" : "#2a1220",
      color: t.scheme === "dark" ? "#ffffff" : "#faf0dd",
      fontSize: 11,
      fontFamily: brandFonts.h700,
      letterSpacing: 0.4,
    },
    meter: {
      alignSelf: "stretch",
      height: 4,
      marginTop: t.spacing.md,
      marginBottom: t.spacing.sm,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accentSoft,
      overflow: "hidden",
    },
    meterFill: {
      height: "100%",
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accent,
    },
    detail: {
      color: t.colors.textFaint,
      fontSize: t.fontSize.meta,
      fontFamily: brandFonts.body,
    },
    accept: {
      alignSelf: "stretch",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 48,
      marginTop: t.spacing.lg,
      paddingHorizontal: t.spacing.md,
      backgroundColor: t.colors.accent,
      borderRadius: t.radius.md,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.accentDeep,
    },
    acceptPressed: {
      transform: [{ translateY: 2 }],
      borderBottomWidth: 1,
    },
    acceptText: {
      color: t.colors.onAccent,
      fontSize: t.fontSize.body,
      fontFamily: brandFonts.h700,
    },
    // El ×2 lleva el MISMO labio oscuro que el primario. Sin él quedaba plano al
    // lado de un botón con relieve y se leía como deshabilitado.
    x2: {
      alignSelf: "stretch",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 44,
      marginTop: t.spacing.sm,
      backgroundColor: t.colors.surface2,
      borderRadius: t.radius.md,
      borderBottomWidth: 3,
      borderBottomColor: t.colors.cardLip,
    },
    x2Pressed: {
      transform: [{ translateY: 2 }],
      borderBottomWidth: 1,
    },
    x2Text: {
      color: t.colors.textSoft,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.h700,
    },
    later: {
      marginTop: t.spacing.xs,
      paddingVertical: t.spacing.xs,
    },
    laterText: {
      color: t.colors.textSoft,
      fontSize: t.fontSize.small,
      fontFamily: brandFonts.body,
    },
  });
