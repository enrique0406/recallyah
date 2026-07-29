import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import PagerView from "react-native-pager-view";
import { Freeze } from "react-freeze";
import { useTabsWithTriggers } from "expo-router/ui";
import { AppTabBar } from "../../src/shell/AppTabBar";
import { registrarControlDePager } from "../../src/shell/pagerGesture";
import { Assistant } from "../../src/features/assistant/Assistant";
import { ProUpgrade } from "../../src/features/config/ProUpgrade";
import { CoinBar } from "../../src/features/coins/CoinBar";
import { CoinFlightLayer } from "../../src/features/coins/CoinFlightLayer";
import { ConfettiLayer } from "../../src/features/celebration/ConfettiLayer";
import { DailyRewardCard } from "../../src/features/coins/DailyRewardCard";
import { useTheme } from "../../src/theme/useTheme";

// Navegación por secciones. El orden fija el de la barra:
// Rutinas (home) · Hábitos · Notas · Calendario · Ajustes.
// (El tipo ScreenTrigger no está exportado en el barrel de expo-router/ui, así que
// se describe acá: `internal` = ruta de la app, con su href.)
const TRIGGERS: { type: "internal"; name: string; href: "/" | "/habitos" | "/notas" | "/calendario" | "/ajustes" }[] = [
  { type: "internal", name: "index", href: "/" },
  { type: "internal", name: "habitos", href: "/habitos" },
  { type: "internal", name: "notas", href: "/notas" },
  { type: "internal", name: "calendario", href: "/calendario" },
  { type: "internal", name: "ajustes", href: "/ajustes" },
];

// FUENTE DE VERDAD del orden (barra + pager). Los triggers no lo garantizan: el
// router registra las rutas por su cuenta y `state.routes` venía en otro orden
// (Ajustes quedaba antes que Calendario). Ajustes va SIEMPRE al final.
const TAB_ORDER = ["index", "habitos", "notas", "calendario", "ajustes"];

// POR QUÉ ESTE LAYOUT ES "A MANO" Y NO EL <Tabs> de siempre:
//
// Queremos el swipe INTERACTIVO (arrastrás y ves las dos secciones moverse con el
// dedo, y podés soltar a mitad de camino). Eso exige tener las pantallas puestas
// una al lado de la otra dentro de un pager; el <Tabs> normal solo renderiza la
// enfocada, así que nunca puede mostrar la de al lado.
//
// El camino habitual (@react-navigation/material-top-tabs) NO sirve: desde SDK 56
// expo-router trae su PROPIO fork de react-navigation y rechaza los paquetes
// externos (falla el bundle con "no longer compatible with react-navigation").
// Lo que sí expone es esta API headless (expo-router/ui): nos da el estado y los
// descriptores de las rutas, y el render lo hacemos nosotros — acá, dentro de un
// PagerView nativo. Las pantallas se siguen definiendo por archivo y el router
// sigue mandando; solo cambia CÓMO se pintan.
export default function TabsLayout() {
  const t = useTheme();
  const { state, descriptors, navigation, NavigationContent } = useTabsWithTriggers({
    triggers: TRIGGERS,
  });

  const pagerRef = useRef<PagerView>(null);

  // Le da a SwipeRow (muchos niveles abajo, en cada fila) una forma de decirle
  // al pager "no me robes el toque" apenas empieza un swipe de fila — ver
  // shell/pagerGesture.ts. setScrollEnabled es un comando nativo imperativo,
  // no una prop: se aplica sin esperar un render de React.
  useEffect(() => {
    registrarControlDePager((enabled) => pagerRef.current?.setScrollEnabled(enabled));
    return () => registrarControlDePager(null);
  }, []);

  // El ORDEN lo mandamos NOSOTROS (TAB_ORDER), no el router: `state.routes` viene
  // en el orden en que el router registró los archivos, que no es el de la barra
  // (por eso Ajustes aparecía antes que Calendario). Acá se reordenan las rutas una
  // vez y TODO —el pager, la barra y el índice— trabaja sobre esa lista.
  const routes = useMemo(
    () =>
      TAB_ORDER.map((name) => state.routes.find((r) => r.name === name)).filter(
        (r): r is (typeof state.routes)[number] => !!r,
      ),
    [state.routes],
  );

  // Índice de la sección enfocada DENTRO de nuestro orden.
  const focusedName = state.routes[state.index]?.name;
  const index = Math.max(
    0,
    routes.findIndex((r) => r.name === focusedName),
  );

  // La barra recibe un estado con NUESTRO orden (mismo shape que espera).
  const barState = useMemo(() => ({ index, routes }), [index, routes]);

  // Montaje perezoso: entrar a la app no debe construir las 5 secciones. Se monta
  // la enfocada y sus VECINAS (el pager tiene que poder mostrarlas mientras
  // arrastrás), y lo ya montado se queda montado.
  const [mounted, setMounted] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setMounted((prev) => {
      const next = { ...prev };
      let changed = false;
      for (let i = index - 1; i <= index + 1; i++) {
        const route = routes[i];
        if (route && !next[route.key]) {
          next[route.key] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [index, routes]);

  // Tocar un ícono de la barra mueve el pager (con animación); arrastrar el pager
  // avisa al router (abajo, en onPageSelected). Los dos sentidos quedan en sync.
  useEffect(() => {
    pagerRef.current?.setPage(index);
  }, [index]);

  const pages = useMemo(
    () =>
      routes.map((route, i) => {
        const isMounted = !!mounted[route.key];
        // Congelamos lo que está a más de una sección de distancia: sigue VISIBLE
        // (Freeze conserva lo último pintado), pero React deja de re-renderizarlo.
        // Sin esto, las 5 pantallas seguirían vivas y suscritas al snapshot, y cada
        // palomeo re-renderizaría también las que no ves.
        const far = Math.abs(i - index) > 1;
        return (
          <View key={route.key} style={styles.page} collapsable={false}>
            {isMounted ? (
              <Freeze freeze={far}>{descriptors[route.key].render()}</Freeze>
            ) : null}
          </View>
        );
      }),
    [routes, descriptors, mounted, index],
  );

  return (
    <NavigationContent>
      <View style={[styles.root, { backgroundColor: t.colors.bg }]}>
        <PagerView
          ref={pagerRef}
          style={styles.root}
          initialPage={index}
          // `overdrag` da el rebote en los extremos en vez de un tope seco.
          overdrag
          onPageSelected={(e) => {
            const next = e.nativeEvent.position;
            const route = routes[next];
            if (route && next !== index) navigation.navigate(route.name);
          }}
        >
          {pages}
        </PagerView>

        {/* La isla flotante de siempre: misma barra, mismo look. */}
        <AppTabBar state={barState} navigation={navigation} />
      </View>
      {/* HUD de saldos: ocupa el lugar que dejó el botón flotante de Pro
          (right: 64), a la izquierda del asistente. Tocarlo abre la tienda. */}
      <CoinBar />
      {/* `ProUpgrade` ya no dibuja botón: solo monta la hoja de Pro, que abren
          los gates de límite y la tarjeta de la tienda. */}
      <ProUpgrade />
      <Assistant />
      {/* Overlay de las monedas del día cerrado. Va último para quedar por
          encima de todo: es lo único que la app pide antes de dejar seguir. */}
      <DailyRewardCard />
      {/* Las monedas en vuelo van ARRIBA DE TODO, incluida la tarjeta: mientras
          el modal se retira, las monedas ya van en camino y tienen que verse por
          delante. No intercepta toques. */}
      <CoinFlightLayer />
      {/* Confeti de celebración al completar un hábito/rutina. Arriba del todo,
          sin interceptar toques. */}
      <ConfettiLayer />
    </NavigationContent>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1 },
});
