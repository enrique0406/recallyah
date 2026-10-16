import { useMemo } from "react";
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../theme/useTheme";
import { tic } from "../lib/sound";

// Forma mínima de las props que pasa el navegador de tabs (evita depender del
// tipo de @react-navigation/bottom-tabs, que no se resuelve directo en pnpm).
interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: {
    emit: (e: {
      type: "tabPress";
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
}

// Tab bar inferior = "isla flotante" del web (.tabbar de index.css): fija abajo,
// separada de los bordes, radio 22, fondo translúcido + borde + sombra pop.
// Íconos de Oscar (03-assets/iconos/tab-*.png, spec "Assets entregados"): SIN
// letras (Oscar las quitó); la pestaña activa a todo color y las demás en gris
// claro, como barra-inferior-iconos.png. Se renderiza absoluto para FLOTAR sobre el
// contenido (no reserva alto); las pantallas dejan `TAB_BAR_CLEARANCE` de padding
// inferior. El blur del web (backdrop-filter) queda para después (expo-blur).

/* eslint-disable @typescript-eslint/no-require-imports */
const icon = (on: ImageSourcePropType, off: ImageSourcePropType) => ({ on, off });
// Orden y metadatos por nombre de ruta (archivos de app/(tabs)/). El label es
// la clave de traducción (ver locales/*/tabs.ts → tabs.tabbar.*), no texto.
const TAB_META: Record<string, { labelKey: string; img: { on: ImageSourcePropType; off: ImageSourcePropType } }> = {
  index: { labelKey: "tabs.tabbar.rutinas", img: icon(require("../../assets/tabs/rutinas.png"), require("../../assets/tabs/rutinas-off.png")) },
  habitos: { labelKey: "tabs.tabbar.habitos", img: icon(require("../../assets/tabs/habitos.png"), require("../../assets/tabs/habitos-off.png")) },
  notas: { labelKey: "tabs.tabbar.notas", img: icon(require("../../assets/tabs/notas.png"), require("../../assets/tabs/notas-off.png")) },
  ligas: { labelKey: "tabs.tabbar.ligas", img: icon(require("../../assets/tabs/ligas.png"), require("../../assets/tabs/ligas-off.png")) },
  ajustes: { labelKey: "tabs.tabbar.ajustes", img: icon(require("../../assets/tabs/ajustes.png"), require("../../assets/tabs/ajustes-off.png")) },
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Alto de la isla (54, Oscar la pidió más chica) + separación del borde (10) + respiro (18). Las pantallas
// suman `insets.bottom` para el padding inferior del contenido scrolleable.
export const TAB_BAR_CLEARANCE = 54 + 10 + 18;

export function AppTabBar({ state, navigation }: TabBarProps) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { bottom: 10 + insets.bottom }]} pointerEvents="box-none">
      <View style={styles.island}>
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const label = tr(meta.labelKey);
          const focused = state.index === index;
          const onPress = () => {
            if (!focused) tic();
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={route.key}
              style={styles.tab}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
            >
              <Image source={focused ? meta.img.on : meta.img.off} style={[styles.icon, focused && styles.iconOn]} resizeMode="contain" fadeDuration={0} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: {
      position: "absolute",
      left: 12,
      right: 12,
      alignItems: "center",
    },
    island: {
      flexDirection: "row",
      width: "100%",
      maxWidth: 400,
      height: 54,
      borderRadius: 20,
      backgroundColor: t.colors.tabbarBg,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: "hidden",
      ...t.shadow.pop,
    },
    tab: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },
    icon: { width: 28, height: 28 },
    iconOn: { width: 32, height: 32 },
  });
