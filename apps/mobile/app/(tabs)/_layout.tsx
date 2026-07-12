import { View } from "react-native";
import { Tabs } from "expo-router";
import { AppTabBar } from "../../src/shell/AppTabBar";
import { TabSwipe } from "../../src/shell/TabSwipe";
import { Assistant } from "../../src/features/assistant/Assistant";
import { ProUpgrade } from "../../src/features/config/ProUpgrade";
import { useTheme } from "../../src/theme/useTheme";

// Navegación por tabs (isla flotante del web). El orden de <Tabs.Screen> fija el
// orden de la barra: Rutinas (home) · Hábitos · Notas · Calendario · Ajustes.
// El <Assistant/> se monta como overlay global (trigger arriba-derecha en todas
// las tabs), igual que el web monta el ChatSheet globalmente.
export default function TabsLayout() {
  const t = useTheme();
  return (
    <View style={{ flex: 1 }}>
      {/* Deslizar en horizontal cambia de sección, en el orden de la barra. Envuelve
          SOLO a las tabs: los overlays (Pro, asistente) quedan fuera para que el
          gesto no se dispare al arrastrar sobre ellos. */}
      <TabSwipe>
        <Tabs
          tabBar={(props) => <AppTabBar {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: t.colors.bg },
            // Desplazamiento lateral entre secciones: acompaña al gesto en vez de
            // aparecer de golpe.
            animation: "shift",
          }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="habitos" />
          <Tabs.Screen name="notas" />
          <Tabs.Screen name="calendario" />
          <Tabs.Screen name="ajustes" />
        </Tabs>
      </TabSwipe>
      <ProUpgrade />
      <Assistant />
    </View>
  );
}
