import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";

// Enlaces legales públicos. Viven acá (y no en cada pantalla) porque los usan
// Ajustes, la hoja de consentimiento de IA y la hoja de Pro: si el dominio cambia,
// cambia en un solo lugar. La política es donde se nombra al proveedor de IA (OpenAI).
export const PRIVACY_URL = "https://app.recallyah.com/legal/privacidad";
export const TERMS_URL = "https://app.recallyah.com/legal/terminos";

/**
 * Abre un enlace legal SIN sacar al usuario de la app: hoja del navegador dentro
 * de Recallyah (Custom Tabs en Android, SFSafariViewController en iOS). Se cierra
 * y volvés justo donde estabas.
 *
 * Por qué importa: con `Linking.openURL` el sistema te expulsa a Chrome, y en el
 * medio de un flujo — aceptar el consentimiento de IA, o peor, una COMPRA — eso
 * mata el flujo: el usuario queda en otra app y muchas veces no vuelve.
 *
 * `expo-web-browser` es un módulo NATIVO: hasta que se recompile el dev client no
 * existe en el binario, así que si falla caemos al navegador externo. Peor que la
 * hoja, pero infinitamente mejor que un botón que no hace nada.
 */
export async function openLegal(url: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(url, {
      // Sin barra de herramientas de lectura ni títulos raros: es un documento.
      enableBarCollapsing: true,
      showTitle: true,
    });
  } catch {
    await Linking.openURL(url).catch(() => {});
  }
}
