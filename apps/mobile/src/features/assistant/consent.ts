import { useCallback } from "react";
import { api } from "../../lib/api";
import { useAuth } from "../../auth/AuthContext";

export { PRIVACY_URL } from "../../lib/links";

// Consentimiento para mandar texto/voz al proveedor externo de IA.
//
// La fuente de verdad es el SERVIDOR (`aiConsent` en /auth/me), no el
// dispositivo: así sobrevive a reinstalaciones y cambios de teléfono, y el
// backend puede rechazar /ai/extract sin consentimiento (la validación no puede
// ser solo del cliente). Por eso acá no hay SecureStore ni AsyncStorage.
export function useAiConsent() {
  const { user, setUser } = useAuth();

  // Devuelve si se pudo guardar. No lanza: el caller decide qué mostrar.
  const setConsent = useCallback(
    async (value: boolean): Promise<boolean> => {
      try {
        const updated = await api.updateProfile({ aiConsent: value });
        setUser(updated);
        return true;
      } catch {
        return false;
      }
    },
    [setUser],
  );

  return { granted: user?.aiConsent ?? false, setConsent };
}
