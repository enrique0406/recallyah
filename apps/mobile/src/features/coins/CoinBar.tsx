import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/useTheme";
import { brandFonts } from "../../theme/fonts";
import { useVw } from "../../theme/scale";
import type { Theme } from "../../theme/theme";
import { useCoins } from "./useCoins";
import { formatCoins } from "./formatCoins";
import { ATERRIZAJE_MS, registerCoinTarget, type Currency } from "./coinFlight";

// Metro resuelve @2x/@3x solo a partir del nombre base, según la densidad de la
// pantalla. Por eso los assets están en las tres densidades y acá se pide una.
const GECKCOIN = require("../../../assets/coins/geckcoin.png");
const GCOIN = require("../../../assets/coins/gcoin.png");


const BUMP_MS = 420;
const CUENTA_MS = 620;

// Cuenta ascendente hacia `valor`. Devuelve [mostrado, subiendo].
//
// El saldo real llega apenas responde el servidor, pero en pantalla tiene que
// subir MIENTRAS las monedas caen: eso es lo que hace sentir que esas monedas
// son las que entraron. Gemelo del hook de la web.
function useCountUp(valor: number): [number, boolean] {
  const [mostrado, setMostrado] = useState(valor);
  const [subiendo, setSubiendo] = useState(false);
  const previo = useRef(valor);
  // La primera vez no se anima: contar de 0 a 2.000.000 al abrir la app sería un
  // contador de casino, no un premio.
  const primera = useRef(true);

  useEffect(() => {
    const desde = previo.current;
    previo.current = valor;

    if (primera.current) {
      primera.current = false;
      setMostrado(valor);
      return;
    }
    // Solo al SUBIR. Gastar baja el número de una: estirar una pérdida con una
    // animación es castigar al usuario.
    if (valor <= desde) {
      setMostrado(valor);
      return;
    }

    setSubiendo(true);
    let raf = 0;
    let inicio = 0;

    const paso = (t: number) => {
      if (!inicio) inicio = t;
      const p = (t - inicio - ATERRIZAJE_MS) / CUENTA_MS;
      if (p < 0) {
        raf = requestAnimationFrame(paso);
        return;
      }
      if (p >= 1) {
        setMostrado(valor);
        setSubiendo(false);
        return;
      }
      const eased = 1 - (1 - p) * (1 - p); // desacelera al final
      setMostrado(Math.round(desde + (valor - desde) * eased));
      raf = requestAnimationFrame(paso);
    };

    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor]);

  return [mostrado, subiendo];
}

// Marca la cápsula cuando el saldo SUBE. Solo al subir: si también saltara al
// bajar, gastar monedas se sentiría como un premio.
function useBumpOnIncrease(value: number) {
  const previo = useRef(value);
  const scale = useSharedValue(1);
  const rot = useSharedValue(0);

  useEffect(() => {
    if (value > previo.current) {
      // Mismo perfil que el @keyframes coin-bump del web: sube rápido al 35% y
      // vuelve con rebote.
      const inn = { duration: BUMP_MS * 0.35, easing: Easing.out(Easing.quad) };
      const out = { duration: BUMP_MS * 0.65, easing: Easing.elastic(1.2) };
      scale.value = withSequence(withTiming(1.22, inn), withTiming(1, out));
      rot.value = withSequence(withTiming(-8, inn), withTiming(0, out));
    }
    previo.current = value;
  }, [value]);

  return useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rot.value}deg` }],
  }));
}

function Capsula({
  img,
  valor,
  nombre,
  styles,
  coin,
}: {
  img: number;
  valor: number;
  nombre: Currency;
  styles: ReturnType<typeof makeStyles>;
  coin: number;
}) {
  const { t: tr } = useTranslation();
  const [mostrado, subiendo] = useCountUp(valor);
  const bump = useBumpOnIncrease(subiendo ? valor : mostrado);
  const ref = useRef<View>(null);

  // La cápsula se anuncia como destino del vuelo. `measureInWindow` da
  // coordenadas de PANTALLA, que es en las que trabaja la capa de vuelo (está
  // en absoluteFill sobre la raíz). Se mide en onLayout y no una sola vez al
  // montar: el HUD se corre si cambia el safe-area (rotación, barra del sistema).
  const medir = () => {
    ref.current?.measureInWindow((x, y, w, h) => {
      registerCoinTarget(nombre, { x: x + w / 2, y: y + h / 2 });
    });
  };

  useEffect(() => () => registerCoinTarget(nombre, null), [nombre]);

  return (
    <View
      ref={ref}
      onLayout={medir}
      style={styles.cap}
      accessibilityLabel={tr("store.coinBar.saldo", { valor, nombre })}
    >
      <Animated.View style={[styles.coinWrap, bump]}>
        <Image source={img} style={{ width: coin, height: coin }} resizeMode="contain" />
      </Animated.View>
      <Text style={styles.n} numberOfLines={1}>
        {formatCoins(mostrado)}
      </Text>
    </View>
  );
}

// Saldos de las dos monedas. Se monta UNA vez en el layout de tabs, así que se
// ve en todas las secciones. Tocarlo abre la tienda.
//
// Diseño (Oscar, 16 oct): las dos monedas A LA PAR (como antes), plata y oro,
// cada una con su número, SIN la cápsula oscura.
//
// Ocupa el lugar exacto que tenía el botón flotante de Pro (right: 64), que se
// retiró: Pro pasó a vivir DENTRO de la tienda, que es donde uno espera
// encontrar lo que se compra. Nadie queda sin camino a Pro — Ajustes ya tenía su
// propia sección, y los gates de límite siguen abriendo la hoja con showPro().
export function CoinBar() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { balances, listo } = useCoins();

  // Relativo al viewport, con topes: en un teléfono angosto la moneda no puede
  // comerse el ancho, y en tablet no puede quedar de juguete.
  const coin = useVw(0.052, { min: 17, max: 24 });
  const styles = useMemo(() => makeStyles(t, coin), [t, coin]);

  // Hasta que llegue el primer dato no se dibuja nada: mostrar 0 y que salte a
  // 24 un segundo después se lee como si el usuario hubiera perdido monedas.
  if (!listo) return null;

  return (
    <Pressable
      onPress={() => router.push("/tienda")}
      accessibilityRole="button"
      accessibilityLabel={tr("store.coinBar.abrirTienda", {
        geckcoin: balances.geckcoin,
        gcoin: balances.gcoin,
      })}
      hitSlop={8}
      style={({ pressed }) => [
        styles.bar,
        { top: insets.top + 12 },
        // Press físico: la píldora se hunde y el labio se adelgaza, igual que
        // el :active del web.
        pressed && styles.barPressed,
      ]}
    >
      <Capsula img={GECKCOIN} valor={balances.geckcoin} nombre="geckcoin" styles={styles} coin={coin} />
      <Capsula img={GCOIN} valor={balances.gcoin} nombre="gcoin" styles={styles} coin={coin} />
    </Pressable>
  );
}

const makeStyles = (t: Theme, coin: number) =>
  StyleSheet.create({
    bar: {
      position: "absolute",
      right: 64,
      // A la par, centradas en el alto del botón del asistente (42).
      minHeight: 42,
      flexDirection: "row",
      alignItems: "center",
      gap: Math.round(coin * 0.6),
      zIndex: 35,
    },
    barPressed: {
      opacity: 0.7,
    },
    cap: {
      flexDirection: "row",
      alignItems: "center",
      gap: Math.round(coin * 0.3),
    },
    coinWrap: {
      alignItems: "center",
      justifyContent: "center",
    },
    n: {
      color: t.colors.text,
      fontSize: Math.round(coin * 0.78),
      lineHeight: Math.round(coin * 1.05),
      fontFamily: brandFonts.h800,
      letterSpacing: -0.3,
      includeFontPadding: false,
    },
  });
