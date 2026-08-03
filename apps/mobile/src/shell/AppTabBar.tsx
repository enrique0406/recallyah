import { useMemo, type ComponentType } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarChartBig, CalendarRange, Files, Settings, Sprout } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "../theme/useTheme";
import { brandFonts } from "../theme/fonts";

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
// Íconos lucide (los mismos del web). Se renderiza absoluto para FLOTAR sobre el
// contenido (no reserva alto); las pantallas dejan `TAB_BAR_CLEARANCE` de padding
// inferior. El blur del web (backdrop-filter) queda para después (expo-blur).

type IconCmp = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

// Orden y metadatos por nombre de ruta (archivos de app/(tabs)/). El label es
// la clave de traducción (ver locales/*/tabs.ts → tabs.tabbar.*), no texto.
const TAB_META: Record<string, { labelKey: string; Icon: IconCmp }> = {
  index: { labelKey: "tabs.tabbar.rutinas", Icon: Sprout },
  habitos: { labelKey: "tabs.tabbar.habitos", Icon: BarChartBig },
  notas: { labelKey: "tabs.tabbar.notas", Icon: Files },
  calendario: { labelKey: "tabs.tabbar.calendario", Icon: CalendarRange },
  ajustes: { labelKey: "tabs.tabbar.ajustes", Icon: Settings },
};

// Alto de la isla (64) + separación del borde (10) + respiro (18). Las pantallas
// suman `insets.bottom` para el padding inferior del contenido scrolleable.
export const TAB_BAR_CLEARANCE = 64 + 10 + 18;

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
          // accentText = navy en claro, azulado claro en oscuro (buen contraste
          // sobre la isla en ambos esquemas). Inactivo = textFaint.
          const color = focused ? t.colors.accentText : t.colors.textFaint;
          const onPress = () => {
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
              <meta.Icon size={24} color={color} strokeWidth={focused ? 2.4 : 2} />
              <Text style={[styles.label, { color }]}>{label}</Text>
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
      maxWidth: 460,
      height: 64,
      borderRadius: 22,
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
    label: {
      fontSize: 9,
      fontFamily: brandFonts.body600,
      // El `tab` es column con alignItems:"center", que mide el label a su ancho
      // intrínseco y en Android clipa el último glifo de Bricolage (Rutina→Rutinas).
      // Estirándolo al ancho del tab + textAlign center, tiene aire de sobra.
      alignSelf: "stretch",
      textAlign: "center",
    },
  });
