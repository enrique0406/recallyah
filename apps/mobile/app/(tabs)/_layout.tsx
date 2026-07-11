import { View } from "react-native";
import { Tabs } from "expo-router";
import { AppTabBar } from "../../src/shell/AppTabBar";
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
      <Tabs
        tabBar={(props) => <AppTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: t.colors.bg },
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="habitos" />
        <Tabs.Screen name="notas" />
        <Tabs.Screen name="calendario" />
        <Tabs.Screen name="ajustes" />
      </Tabs>
      <ProUpgrade />
      <Assistant />
    </View>
  );
}
