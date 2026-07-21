import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { STAGGER_MS, VUELO_MS, useCoinFlight, type Currency, type Punto } from "./coinFlight";

const IMGS: Record<Currency, number> = {
  geckcoin: require("../../../assets/coins/geckcoin.png"),
  gcoin: require("../../../assets/coins/gcoin.png"),
};

const TAMAÑO = 24;

// Las dos fases del vuelo (mismo diseño que la web):
//   1. ESTALLIDO — todas salen del mismo punto hacia afuera, en abanico.
//   2. SUCCIÓN  — convergen al HUD acelerando, como imantadas.
// La versión "arco alto + giro de 540°" que se probó primero en web se leía como
// un revoleo desordenado; esto lee como monedas yendo a un lugar.
const SALIDA = Easing.bezier(0.16, 1, 0.3, 1);
const LLEGADA = Easing.bezier(0.65, 0, 0.85, 0.4);

const FASE_1 = VUELO_MS * 0.34;
const FASE_2 = VUELO_MS * 0.66;

function MonedaVoladora({
  img,
  origen,
  destino,
  indice,
  total,
}: {
  img: number;
  origen: Punto;
  destino: Punto;
  indice: number;
  total: number;
}) {
  // El abanico se reparte en partes IGUALES (no al azar) para que quede parejo;
  // el azar solo desordena un poco el radio y el ángulo.
  const angulo = (indice / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
  const radio = 46 + Math.random() * 34;
  const bx = origen.x + Math.cos(angulo) * radio;
  const by = origen.y + Math.sin(angulo) * radio * 0.72; // achatado: la pantalla es alta

  const dx = destino.x + (Math.random() - 0.5) * 12;
  const dy = destino.y + (Math.random() - 0.5) * 12;

  const giro = (indice % 2 === 0 ? 1 : -1) * (140 + Math.random() * 100);

  const x = useSharedValue(origen.x);
  const y = useSharedValue(origen.y);
  const escala = useSharedValue(0.3);
  const rot = useSharedValue(0);
  const op = useSharedValue(0);

  useEffect(() => {
    const delay = indice * STAGGER_MS;
    const f1 = { duration: FASE_1, easing: SALIDA };
    const f2 = { duration: FASE_2, easing: LLEGADA };

    x.value = withDelay(delay, withSequence(withTiming(bx, f1), withTiming(dx, f2)));
    y.value = withDelay(delay, withSequence(withTiming(by, f1), withTiming(dy, f2)));
    escala.value = withDelay(delay, withSequence(withTiming(1, f1), withTiming(0.4, f2)));
    rot.value = withDelay(
      delay,
      withSequence(withTiming(giro * 0.25, f1), withTiming(giro, f2)),
    );
    // Aparece de golpe y se apaga solo AL FINAL, ya encima del destino. Si se
    // desvanece a mitad de camino parece que las monedas se pierden.
    op.value = withDelay(
      delay,
      withSequence(
        withTiming(1, { duration: VUELO_MS * 0.08 }),
        withTiming(1, { duration: VUELO_MS * 0.86 }),
        withTiming(0, { duration: VUELO_MS * 0.06 }),
      ),
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: op.value,
    transform: [
      { translateX: x.value - TAMAÑO / 2 },
      { translateY: y.value - TAMAÑO / 2 },
      { scale: escala.value },
      { rotate: `${rot.value}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.coin, style]} pointerEvents="none">
      <Image source={img} style={styles.img} resizeMode="contain" />
    </Animated.View>
  );
}

// Capa de las monedas en vuelo. Se monta UNA vez, arriba del todo, y no
// intercepta toques. Va montada en el layout de tabs junto al HUD.
export function CoinFlightLayer() {
  const vuelos = useCoinFlight((s) => s.vuelos);
  if (vuelos.length === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {vuelos.map((v) =>
        Array.from({ length: v.total }, (_, i) => (
          <MonedaVoladora
            key={`${v.id}-${i}`}
            img={IMGS[v.currency]}
            origen={v.origen}
            destino={v.destino}
            indice={i}
            total={v.total}
          />
        )),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  coin: {
    position: "absolute",
    left: 0,
    top: 0,
    width: TAMAÑO,
    height: TAMAÑO,
  },
  img: { width: "100%", height: "100%" },
});
