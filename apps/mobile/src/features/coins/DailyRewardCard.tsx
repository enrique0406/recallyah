import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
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
import { useTranslation } from "react-i18next";
import { flyCoins } from "./coinFlight";
import { playCoinBurst } from "../../lib/sound";
import { useRewardedAds } from "../ads";
import { dialogConfirm, dialogError, AdSafeModal, whenDialogSurfaceIdle } from "../../shell/dialog";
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
  adsHabilitados: true,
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
  const { t: tr } = useTranslation();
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
  // El ×2 esperando al servidor (cobro + bonus, encadenados). `coins.ocupado`
  // no alcanza: entre las dos mutaciones hay un instante en que ninguna está en
  // vuelo y el botón volvería a estar tocable.
  const [duplicando, setDuplicando] = useState(false);
  // iOS: AdMob no puede presentarse encima de este <Modal>. Lo escondemos
  // ANTES de lanzar el video y lo volvemos a mostrar si el anuncio no pagó.
  const [esconderParaAnuncio, setEsconderParaAnuncio] = useState(false);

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
  const cobrar = (fn: () => void, monedas = pending.cobrable) => {
    if (ocupado) return;
    coinRef.current?.measureInWindow((x, y, w, h) => {
      volar(monedas, { x: x + w / 2, y: y + h / 2 });
    });
    fn();
    setTimeout(() => setCerrada(true), 220);
  };

  /**
   * Dónde nace el vuelo, medido AHORA. El ×2 tiene que llamarlo antes de cobrar:
   * al asentarse el cobro la tarjeta deja de ser `visible` y se desmonta, y con
   * ella se va `coinRef` — medir después devolvería null y no volaría nada.
   */
  const medirOrigen = () =>
    new Promise<{ x: number; y: number } | null>((resolver) => {
      const nodo = coinRef.current;
      if (!nodo) return resolver(null);
      nodo.measureInWindow((x, y, w, h) => resolver({ x: x + w / 2, y: y + h / 2 }));
    });

  // El vuelo + el sonido, sin la parte de cobrar. `CoinFlightLayer` vive en la
  // raíz, así que esto sigue funcionando aunque la tarjeta ya no esté montada.
  const volar = (monedas: number, origen: { x: number; y: number } | null) => {
    if (origen) flyCoins("geckcoin", origen, monedas);
    playCoinBurst(monedas);
  };

  // En vista previa no se cobra de verdad (no hay día cerrado que cobrar), pero
  // el saldo se acredita en local para ver el efecto completo: vuelo, sonido y
  // contador subiendo.
  const aceptar = PREVIEW ? () => previewCredit(qc, pending.cobrable) : coins.aceptar;
  // En vista previa el ×2 acredita el DOBLE de una, para que el saldo coincida
  // con las monedas que vuelan. En real son dos llamadas encadenadas.
  const duplicar = PREVIEW ? () => previewCredit(qc, pending.cobrable * 2) : coins.duplicar;

  // No hay nada que mostrar si: no cargó, no hay día cerrado, ya se cobró, o el
  // día se falló entero (cobrable 0). De un día en cero no vale la pena hacer
  // ceremonia.
  const visible =
    listo && !cerrada && !!pending.day && !pending.cobrado && pending.cobrable > 0;

  // Anuncio recompensado para el ×2. Se precarga SOLO si la tarjeta está en
  // pantalla y el backend habilitó el duplicado: pedir un anuncio que nadie va a
  // mirar ensucia las métricas de AdMob.
  const ads = useRewardedAds({ precargar: visible && pending.adsHabilitados });

  // El ×2 en UN SOLO toque: opt-in → anuncio → cobro del día + bonus, y la
  // tarjeta recién se va cuando las dos partes entraron.
  //
  // Por qué se cobra DESPUÉS del anuncio y esperando al servidor (y no como el
  // botón normal, que vuela primero y confía): acá son dos llamadas encadenadas
  // —`/coins/claim` y después `/coins/ad-bonus`, que exige el día ya cobrado—,
  // así que si volara antes tendría que adivinar el total y podría mostrar el
  // doble de monedas cuando solo entró la mitad. El usuario ya esperó el
  // anuncio; un instante más con el spinner del botón es preferible a un número
  // que miente.
  //
  // En vista previa no hay anuncio que mostrar (Expo Go no trae el módulo
  // nativo) ni día real que cobrar, así que se saltea todo.
  const duplicarConAnuncio = async () => {
    if (ocupado || ads.ocupado || duplicando) return;
    if (PREVIEW) {
      cobrar(duplicar, pending.cobrable * 2);
      return;
    }
    // El monto se congela ACÁ: apenas el cobro entra, el servidor devuelve
    // `cobrable: 0` y leerlo después daría cero en el vuelo y en los textos.
    const base = pending.cobrable;
    // Medir y bajar ESTE Modal antes del opt-in: en iOS un <Modal> de RN encima
    // de otro (y encima de AdMob) tapa el video y pega la app.
    const origen = await medirOrigen();
    setEsconderParaAnuncio(true);
    await whenDialogSurfaceIdle();

    // Opt-in antes de lanzar el video. La política de anuncios recompensados de
    // Google pide que el usuario elija verlo sabiendo qué gana y pudiendo decir
    // que no; el botón solo no alcanza.
    const quiere = await dialogConfirm({
      title: tr("store.recompensaDiaria.anuncioTitulo", { doble: base * 2 }),
      message: tr("store.recompensaDiaria.anuncioMensaje", { base, doble: base * 2 }),
      confirmText: tr("store.recompensaDiaria.verAnuncio"),
      cancelText: tr("store.recompensaDiaria.ahoraNo"),
    });
    if (!quiere) {
      setEsconderParaAnuncio(false);
      return;
    }

    const r = await ads.ver();

    if (r.error === "load-failed" || r.error === "show-failed" || r.error === "unavailable") {
      setEsconderParaAnuncio(false);
      if (r.error === "unavailable") {
        void dialogError(tr("store.verAnuncio.sinAnunciosTitulo"), tr("store.verAnuncio.sinAnunciosMensaje"));
      } else {
        void dialogError(
          tr("store.recompensaDiaria.errorMostrarTitulo"),
          tr("store.recompensaDiaria.errorMostrarMensaje"),
        );
      }
      return;
    }
    // Lo cerró antes de terminar: no hay premio y no hace falta decirle nada —
    // la tarjeta sigue ahí para cobrar normal.
    if (!r.earned) {
      setEsconderParaAnuncio(false);
      return;
    }

    setDuplicando(true);
    const doble = await coins.cobrarYDuplicar();
    setDuplicando(false);

    // `doble` false = el ×2 no entró. El cobro base sí pudo haber entrado, así
    // que volamos lo que realmente se acreditó, no lo que prometimos.
    volar(doble ? base * 2 : base, origen);
    setTimeout(() => setCerrada(true), 220);

    if (!doble) {
      void dialogError(
        tr("store.recompensaDiaria.dobleErrorTitulo"),
        tr("store.recompensaDiaria.dobleErrorMensaje", { base }),
      );
    }
  };

  if (!visible) return null;

  return (
    <AdSafeModal
      visible={!esconderParaAnuncio}
      transparent
      animationType="fade"
      onRequestClose={() => setCerrada(true)}
    >
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityLabel={tr("store.recompensaDiaria.monedasDelDia")}>
          {/* LA FIRMA: la moneda ROMPE el borde superior, igual que en la cápsula
              del HUD se sale por la izquierda. Es el mismo gesto de la marca. */}
          <Animated.View ref={coinRef} style={[styles.coinWrap, flotaStyle]}>
            <Image source={GECKCOIN} style={styles.coin} resizeMode="contain" />
          </Animated.View>

          <Text style={styles.eyebrow}>{tr("store.recompensaDiaria.ayer")}</Text>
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
            accessibilityLabel={tr("store.recompensaDiaria.cumplidosA11y", {
              cumplidos: pending.cumplidos,
              programados: pending.programados,
            })}
          >
            <Animated.View style={[styles.meterFill, barraStyle]} />
          </View>
          <Text style={styles.detail}>
            {tr("store.recompensaDiaria.deEventos", {
              cumplidos: pending.cumplidos,
              programados: pending.programados,
              count: pending.programados,
            })}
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
              <Text style={styles.acceptText}>{tr("store.recompensaDiaria.cobrar", { cobrable: pending.cobrable })}</Text>
            )}
          </Pressable>

          {/* Dos condiciones, las dos necesarias: que el backend lo habilite
              (ADS_ENABLED → `adsHabilitados`) y que este dispositivo pueda mostrar
              anuncios. Si no hay anuncio posible no ofrecemos el ×2: cobrar el
              doble sin mostrar nada sería regalar monedas por una promesa que no
              se cumple. */}
          {pending.adsHabilitados && (PREVIEW || ads.disponible) ? (
            <Pressable
              onPress={() => void duplicarConAnuncio()}
              disabled={ocupado || ads.ocupado || duplicando}
              accessibilityRole="button"
              accessibilityState={{ busy: ads.ocupado || duplicando }}
              style={({ pressed }) => [
                styles.x2,
                pressed && !ocupado && styles.x2Pressed,
                (ads.ocupado || duplicando) && { opacity: 0.7 },
              ]}
            >
              {ads.ocupado || duplicando ? (
                <ActivityIndicator size="small" color={t.colors.textSoft} />
              ) : (
                <Text style={styles.x2Text}>{tr("store.recompensaDiaria.verAnuncioX2")}</Text>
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
            <Text style={styles.laterText}>{tr("store.recompensaDiaria.ahoraNo")}</Text>
          </Pressable>
        </View>
      </View>
    </AdSafeModal>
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
