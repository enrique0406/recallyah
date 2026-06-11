import { Capacitor } from '@capacitor/core';

// ¿Corremos dentro de la cáscara nativa de Capacitor (Android/iOS)?
// En la WEB (incluida la PWA instalada) esto es SIEMPRE false: todo el camino
// nativo de abajo queda dormido y la web sigue con su cookie httpOnly intacta.
export const IS_NATIVE = Capacitor.isNativePlatform();

const TOKEN_KEY = 'recallyah:auth-token';

// Token de sesión (JWT) SOLO para móvil. Se manda como `Authorization: Bearer`
// porque la cookie del backend no viaja cross-origin desde el WebView. En web
// no se usa ni se guarda. El localStorage del WebView persiste entre arranques.
// (Mejora futura: @capacitor/preferences o almacenamiento seguro del dispositivo.)
export function getAuthToken(): string | null {
  if (!IS_NATIVE) return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  if (!IS_NATIVE) return;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
