import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { IS_NATIVE } from './native';

// Vibración corta del "golpe de dopamina" al completar. En móvil usa el motor
// háptico nativo (más rico y consistente); en web cae al navigator.vibrate de
// siempre. Nunca lanza.
export function tapHaptic(): void {
  if (IS_NATIVE) {
    // El plugin nativo activo necesita el proyecto Android/iOS generado; mientras
    // tanto, en el WebView nativo esto se resuelve a no-op sin romper nada.
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
    return;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(20);
  }
}
