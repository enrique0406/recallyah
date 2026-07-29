// Coordinación entre SwipeRow (gesto de swipe de una fila) y el PagerView de
// secciones (app/(tabs)/_layout.tsx). Singleton de módulo, mismo patrón que
// dialogStore: SwipeRow vive muchos niveles abajo del PagerView y necesita
// avisarle "no me robes el toque" sin arrastrar contexto por todo el árbol.
//
// POR QUÉ HACE FALTA: el swipe de sección es un gesto NATIVO del PagerView
// (react-native-pager-view), no un Gesture.Pan de gesture-handler — no negocia
// con el pan de la fila como sí lo haría otro gesto de RNGH entre sí. Los dos
// evalúan su propio umbral de movimiento (touch-slop) en paralelo desde que el
// dedo toca la fila, y quien lo cruce primero se queda con el gesto: por eso el
// cambio de sección "a veces" le gana al swipe de completar/archivar.
//
// setScrollEnabled del PagerView es un COMANDO nativo imperativo (no la prop
// declarativa `scrollEnabled`, que pasaría por un render de React): se aplica
// directo en el hilo nativo, así llega a tiempo para ganarle la carrera.
let setPagerScrollEnabled: ((enabled: boolean) => void) | null = null;
let filasTocando = 0;

/** Llamado una sola vez desde `_layout.tsx` con el ref del PagerView. */
export function registrarControlDePager(fn: ((enabled: boolean) => void) | null): void {
  setPagerScrollEnabled = fn;
}

/** Llamar en `onBegin` del pan de la fila: bloquea el swipe de sección. */
export function filaTocada(): void {
  filasTocando++;
  if (filasTocando === 1) setPagerScrollEnabled?.(false);
}

/** Llamar en `onFinalize` del pan de la fila: corre siempre, gane, falle o cancele. */
export function filaSoltada(): void {
  filasTocando = Math.max(0, filasTocando - 1);
  if (filasTocando === 0) setPagerScrollEnabled?.(true);
}
