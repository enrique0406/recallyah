import { View } from "react-native";
import { ComingSoon } from "../../src/shell/ComingSoon";
import { Button } from "../../src/components";
import { useAuth } from "../../src/auth/AuthContext";

// Ajustes = ConfigScreen del web (Fase 5). Por ahora, el placeholder + cerrar
// sesión (que hasta acá vivía en Hábitos).
export default function AjustesScreen() {
  const { signOut } = useAuth();
  return (
    <ComingSoon title="Ajustes" subtitle="Tu cuenta y preferencias." phase="Fase 5">
      <View style={{ alignSelf: "stretch", marginTop: 12 }}>
        <Button title="Cerrar sesión" variant="ghost" onPress={signOut} />
      </View>
    </ComingSoon>
  );
}
